import { test } from "node:test";
import assert from "node:assert/strict";
import {
  getSeason,
  millisecondsUntilTomorrow,
  seasonalOptions,
} from "./seasons.js";

test("every month maps to a Northern Hemisphere season", () => {
  const expected = [
    "winter",
    "winter",
    "spring",
    "spring",
    "spring",
    "summer",
    "summer",
    "summer",
    "autumn",
    "autumn",
    "autumn",
    "winter",
  ];
  for (let month = 0; month < 12; month++)
    assert.equal(getSeason(new Date(2026, month, 15)), expected[month]);
});

test("all season boundaries change at local midnight, including the next year", () => {
  for (const [year, month, day, before, after] of [
    [2028, 1, 29, "winter", "spring"],
    [2026, 4, 31, "spring", "summer"],
    [2026, 7, 31, "summer", "autumn"],
    [2026, 10, 30, "autumn", "winter"],
    [2026, 11, 31, "winter", "winter"],
  ]) {
    const lastMoment = new Date(year, month, day, 23, 59, 59, 999);
    assert.equal(getSeason(lastMoment), before);
    assert.equal(millisecondsUntilTomorrow(lastMoment), 1);
    assert.equal(getSeason(new Date(lastMoment.getTime() + 1)), after);
  }
});

test("effects are bounded, noninteractive and lighter on mobile", () => {
  for (const season of ["winter", "spring", "summer", "autumn"]) {
    const desktop = seasonalOptions(season);
    const mobile = seasonalOptions(season, true);
    assert.equal(desktop.fpsLimit, 60);
    assert.equal(desktop.detectRetina, false);
    assert.equal(desktop.fullScreen.enable, false);
    assert.equal(desktop.pauseOnBlur, true);
    assert.ok(desktop.particles.number.limit.value <= 54);
    assert.ok(mobile.particles.number.limit.value <= 27);
    assert.ok(
      mobile.particles.number.limit.value <
        desktop.particles.number.limit.value,
    );
    assert.ok(desktop.particles.opacity.value.max <= 0.9);
    assert.equal(desktop.interactivity, undefined);
  }
  assert.equal(
    seasonalOptions("autumn").particles.shape.options.image.src,
    "/seasonal/leaf.svg",
  );
  assert.equal(
    seasonalOptions("spring").particles.shape.options.image.src,
    "/seasonal/blossom.svg",
  );
});

test("every season responds to desktop pointers without click or touch interactions", () => {
  for (const season of ["winter", "spring", "summer", "autumn"]) {
    const options = seasonalOptions(season, false, true);
    assert.equal(options.interactivity.detectsOn, "window");
    assert.equal(
      options.interactivity.events.onHover.mode,
      season === "summer" ? "attract" : "repulse",
    );
    assert.equal(options.interactivity.events.onClick.enable, false);
    assert.equal(options.interactivity.modes.attract.restore.enable, true);
    assert.equal(seasonalOptions(season, true, true).interactivity, undefined);
    assert.equal(
      seasonalOptions(season, false, false).interactivity,
      undefined,
    );
  }
});

test("layered snow, blossoms and leaves enter only at the top and scatter near the mouse", () => {
  for (const season of ["winter", "spring", "autumn"]) {
    const options = seasonalOptions(season, false, true);
    assert.equal(options.particles.number.value, 0);
    assert.equal(options.particles.number.limit.mode, "wait");
    assert.equal(options.emitters.length, 3);
    for (const emitter of options.emitters) {
      assert.equal(emitter.position.y, 0);
      assert.equal(emitter.size.height, 0);
      assert.equal(emitter.size.width, 100);
      assert.equal(emitter.particles.wobble.enable, true);
    }
    assert.ok(
      options.emitters[0].particles.size.value.max <
        options.emitters[2].particles.size.value.max,
    );
    assert.ok(
      options.emitters[0].particles.move.speed.max <
        options.emitters[2].particles.move.speed.max,
    );
    assert.equal(seasonalOptions(season, true).emitters.length, 2);
    assert.equal(options.particles.move.direction, "bottom");
    assert.equal(options.particles.move.straight, true);
    assert.equal(options.particles.move.drift, 0);
    assert.equal(options.particles.move.outModes.default, "destroy");
    assert.equal(options.interactivity.events.onHover.mode, "repulse");
  }
  assert.equal(seasonalOptions("summer").emitters, undefined);
  assert.equal(
    seasonalOptions("summer").particles.move.path.generator,
    "perlinNoise",
  );
});
