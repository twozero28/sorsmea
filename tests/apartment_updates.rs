use laravel::process;
use laravel::testing::prelude::*;
use laravel::time::Timestamp;

const COLLECT: &str = "node '--max-old-space-size=4096' bootstrap/apartments/run.js scheduled";
const TICK: &str = "update-apartments";

#[laravel::test]
async fn updates_once_per_seoul_deadline_and_catches_up_after_downtime(app: Application) -> laravel::Result<()> {
    let processes = process::fake();
    app.travel_to("2027-01-04T18:59:00Z".parse::<Timestamp>()?);
    app.tick(TICK).await?;
    app.tick(TICK).await?;
    processes.assert_ran_times(COLLECT, 1);

    app.travel_to("2027-01-04T19:00:00Z".parse::<Timestamp>()?);
    app.tick(TICK).await?;
    app.tick(TICK).await?;
    processes.assert_ran_times(COLLECT, 2);

    app.travel_to("2027-04-20T01:00:00Z".parse::<Timestamp>()?);
    app.tick(TICK).await?;
    app.tick(TICK).await?;
    processes.assert_ran_times(COLLECT, 3);
    Ok(())
}

#[laravel::test]
async fn retries_failures_twice_at_half_hour_intervals_then_waits_for_next_month(
    app: Application,
) -> laravel::Result<()> {
    let processes = process::fake().with(COLLECT, process::result().exit_code(1));
    app.travel_to("2027-01-04T19:00:00Z".parse::<Timestamp>()?);
    assert!(app.tick(TICK).await.is_err());
    app.travel(29.minutes());
    app.tick(TICK).await?;
    processes.assert_ran_times(COLLECT, 1);

    app.travel(1.minute());
    assert!(app.tick(TICK).await.is_err());
    app.travel(30.minutes());
    assert!(app.tick(TICK).await.is_err());
    app.travel(1.day());
    app.tick(TICK).await?;
    processes.assert_ran_times(COLLECT, 3);

    app.travel_to("2027-02-04T19:00:00Z".parse::<Timestamp>()?);
    assert!(app.tick(TICK).await.is_err());
    processes.assert_ran_times(COLLECT, 4);
    Ok(())
}

#[laravel::test]
async fn timeout_can_recover_and_success_stops_retries(app: Application) -> laravel::Result<()> {
    let processes = process::fake().with(
        COLLECT,
        process::sequence([process::result().timed_out(), process::result()]),
    );
    app.travel_to("2027-01-10T00:00:00Z".parse::<Timestamp>()?);
    assert!(app.tick(TICK).await.is_err());
    app.travel(31.minutes());
    app.tick(TICK).await?;
    app.travel(1.day());
    app.tick(TICK).await?;
    processes.assert_ran_times(COLLECT, 2);
    Ok(())
}
