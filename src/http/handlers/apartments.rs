use laravel::prelude::*;

use crate::apartments::{self, Search};

pub async fn index(Valid(input): Valid<Search>) -> laravel::Result<Response> {
    let result = apartments::rank(input).await?;
    Ok(Json(result).with_header("cache-control", "private, no-store"))
}

pub async fn history(Params((revision, code)): Params<(i64, String)>) -> laravel::Result<Response> {
    let result = apartments::history(revision, code).await?;
    Ok(Json(result).with_header("cache-control", "no-store"))
}
