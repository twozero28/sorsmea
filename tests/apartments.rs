use laravel::db;
use laravel::testing::prelude::*;
use serde_json::Value;
use std::sync::{
    Arc,
    atomic::{AtomicUsize, Ordering},
};

const PATH: &str = "/api/apartments/ranking";

fn request() -> Value {
    let preferences = vec![json!({"target":80, "weight":55, "tolerance":10}); 6];
    json!({"model":1, "preferences":preferences, "page":1})
}

#[laravel::test]
async fn invalid_preferences_and_unavailable_catalogs_do_not_produce_rankings(app: Application) {
    app.post(PATH).json(request()).await.assert_status(503);
    let mut invalid = request();
    invalid["preferences"][2]["weight"] = json!(0);
    app.post(PATH).json(invalid).await.assert_status(422);

    let mut reversed = request();
    reversed["min_price"] = json!(50000);
    reversed["max_price"] = json!(40000);
    app.post(PATH).json(reversed).await.assert_status(422);
}

#[laravel::test]
async fn filters_keep_national_positions_and_use_one_matching_latest_sale(app: Application) -> laravel::Result<()> {
    let connection = db::connection("apartments")?;
    let sources = json!({"total":23, "located":22, "priced":1, "regions":["서울특별시"]}).to_string();
    let revision = db::query!(
        connection,
        "INSERT INTO apartment_catalogs (sources) VALUES ({sources}) RETURNING revision"
    )
    .scalar::<i64>()
    .await?
    .unwrap();
    let sales = json!([
        {"date":"2021-12-01","area":59.8,"price":30000},
        {"date":"2021-12-01","area":59.8,"price":32000},
        {"date":"2018-01-01","area":84.9,"price":60000}
    ]);

    for index in 1..=23 {
        let code = format!("A{index:02}");
        let mut summary = json!({
            "code":code, "name":format!("푸른 숲 {index}단지"), "road":"테스트로 1",
            "address":"서울특별시 강남구", "year":2000+index,
            "location":[127.0,37.0], "facts":[50,45,550,70,155,0], "latest":[]
        });
        if index == 22 {
            summary["latest"] = sales.clone();
            summary["facts"] = json!([null, 2, 3, 5, 1, 0]);
        }
        if index == 23 {
            summary["location"] = Value::Null;
            summary["facts"] = json!([null, null, null, null, null, null]);
        }
        let mut history = summary["latest"].clone();
        if index == 22 {
            history
                .as_array_mut()
                .unwrap()
                .push(json!({"date":"2015-01-01","area":84.9,"price":30000}));
        }
        let history = history.to_string();
        let summary = summary.to_string();
        db::query!(connection, "INSERT INTO apartment_buildings (revision,code,summary,history) VALUES ({revision},{code},{summary},{history})")
            .statement().await?;
    }

    let mut query = request();
    let first = app.post(PATH).json(&query).await;
    first.assert_ok().assert_header("cache-control", "private, no-store");
    assert_eq!(first.json()["ranked"], 22);
    assert_eq!(first.json()["items"].as_array().unwrap().len(), 20);

    query["revision"] = json!(revision);
    query["page"] = json!(2);
    let page = app.post(PATH).json(&query).await.json();
    assert_eq!(page["items"][0]["rank"], 21);
    assert_eq!(page["items"][1]["coverage"], 83);
    assert_eq!(page["items"][1]["latest"], sales);

    query["page"] = json!(1);
    query["query"] = json!("푸른숲 23");
    let missing = app.post(PATH).json(&query).await.json();
    assert_eq!(missing["count"], 1);
    assert!(missing["items"][0]["rank"].is_null());

    query["query"] = json!("강남");
    query["region"] = json!("서울특별시");
    query["min_year"] = json!(2022);
    query["min_area"] = json!(84.9);
    query["max_area"] = json!(84.9);
    query["max_price"] = json!(32000);
    app.post(PATH).json(&query).await.assert_json_path("count", 0);
    query["max_price"] = json!(60000);
    let filtered = app.post(PATH).json(&query).await.json();
    assert_eq!(filtered["items"][0]["rank"], 22);
    assert_eq!(filtered["items"][0]["score"], page["items"][1]["score"]);
    assert_eq!(filtered["items"][0]["latest"], json!([sales[2]]));
    app.get(format!("/api/apartments/{revision}/A22/sales"))
        .await
        .assert_ok()
        .assert_json_path("3.price", 30000);
    app.get(format!("/api/apartments/{revision}/A24/sales"))
        .await
        .assert_not_found();
    query["revision"] = json!(revision + 10);
    app.post(PATH).json(query).await.assert_status(409);
    Ok(())
}

#[laravel::test]
async fn road_address_search_matches_the_district_and_preserves_townships(app: Application) -> laravel::Result<()> {
    let connection = db::connection("apartments")?;
    let cases = [
        ("A", "서울특별시 강북구 수유동 279-74", "한천로 1174"),
        ("B", "서울특별시 도봉구 창동 10", "한천로 1174"),
        ("C", "경기도 용인처인구 포곡읍 삼계리 115-2", "백옥대로1910번길 11"),
        ("D", "세종특별자치시  반곡동 851", "반곡로 14"),
        ("E", "세종특별자치시  연동면 명학리 255", "태산로 58"),
        ("F", "부산광역시 연제구 거제동 739-10", "124"),
    ];
    let sources = json!({"total":cases.len()}).to_string();
    db::query!(
        connection,
        "INSERT INTO apartment_catalogs (revision,sources) VALUES (17,{sources})"
    )
    .statement()
    .await?;
    for (code, address, road) in cases {
        let summary = json!({
            "code":code, "name":"테스트마을", "address":address, "road":road, "year":2020,
            "location":[127.0,37.0], "facts":[50,45,550,70,155,0], "latest":[]
        })
        .to_string();
        db::query!(
            connection,
            "INSERT INTO apartment_buildings (revision,code,summary,history) VALUES (17,{code},{summary},'[]')"
        )
        .statement()
        .await?;
    }

    for (keyword, expected) in [
        ("한천로 1174", vec!["A", "B"]),
        ("서울특별시 강북구 한천로 1174", vec!["A"]),
        ("도봉구한천로1174", vec!["B"]),
        ("경기도 용인시 처인구 포곡읍 백옥대로1910번길 11", vec!["C"]),
        ("용인처인구 포곡읍 백옥대로1910번길", vec!["C"]),
        ("세종특별자치시 반곡로 14", vec!["D"]),
        ("세종특별자치시 연동면 태산로 58", vec!["E"]),
        ("부산광역시 연제구 124", vec![]),
    ] {
        let mut query = request();
        query["query"] = json!(keyword);
        let result = app.post(PATH).json(query).await;
        result.assert_ok();
        let body = result.json();
        let codes: Vec<_> = body["items"]
            .as_array()
            .unwrap()
            .iter()
            .map(|b| b["code"].as_str().unwrap())
            .collect();
        assert_eq!(codes, expected, "{keyword}");
    }
    Ok(())
}

#[laravel::test]
async fn searches_share_each_published_catalog_until_it_expires(app: Application) -> laravel::Result<()> {
    let connection = db::connection("apartments")?;
    let sources = json!({"total":1, "located":1, "priced":0, "regions":["경기도"]}).to_string();
    for (revision, address) in [
        (101, "경기도 부천원미구 상동 394"),
        (102, "경기도 수원영통구 매탄동 50"),
    ] {
        let summary = json!({
            "code":"A", "name":"전국마을", "aliases":["전국마을 한국"], "road":"테스트로 1",
            "address":address, "year":2020, "location":[127.0,37.0], "facts":[50,45,550,70,155,0], "latest":[]
        })
        .to_string();
        db::query!(
            connection,
            "INSERT INTO apartment_catalogs (revision,sources) VALUES ({revision},{sources})"
        )
        .statement()
        .await?;
        db::query!(
            connection,
            "INSERT INTO apartment_buildings (revision,code,summary,history) VALUES ({revision},'A',{summary},'[]')"
        )
        .statement()
        .await?;
    }

    let reads = Arc::new(AtomicUsize::new(0));
    let counter = reads.clone();
    db::listen(move |query| {
        if query.sql.contains("apartment_buildings") {
            counter.fetch_add(1, Ordering::Relaxed);
        }
    });
    for (revision, keyword) in [
        (101, "경기도 부천시 원미구 상동"),
        (102, "수원시영통구"),
        (101, "부천원미구"),
        (102, "전국마을한국"),
    ] {
        let mut query = request();
        query["revision"] = json!(revision);
        query["query"] = json!(keyword);
        let result = app.post(PATH).json(query).await;
        result
            .assert_ok()
            .assert_json_path("count", 1)
            .assert_json_path("revision", revision);
        assert!(result.json()["items"][0].get("aliases").is_none());
    }
    assert_eq!(reads.load(Ordering::Relaxed), 2);

    db::query!(
        connection,
        "UPDATE apartment_catalogs SET published_at='2026-12-25T20:00:00Z' WHERE revision=102"
    )
    .statement()
    .await?;
    app.post(PATH)
        .json(request())
        .await
        .assert_json_path("date", "2026-12-26");
    assert_eq!(reads.load(Ordering::Relaxed), 3);

    db::query!(connection, "DELETE FROM apartment_catalogs WHERE revision=101")
        .statement()
        .await?;
    let mut expired = request();
    expired["revision"] = json!(101);
    app.post(PATH).json(expired).await.assert_status(409);
    app.get("/api/apartments/101/A/sales").await.assert_status(409);
    Ok(())
}
