const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const ActivityTemplate = require("../src/models/ActivityTemplate");

const createValidActivity = (overrides = {}) => ({
  user: new mongoose.Types.ObjectId(),
  name: "Read Qur'an",
  category: "quran",
  target: 2,
  unit: "pages",
  ...overrides,
});

describe("ActivityTemplate validation", () => {
  it("accepts a boolean activity with target exactly 1", async () => {
    const activity = new ActivityTemplate(
      createValidActivity({
        name: "Pray Fajr",
        category: "salah",
        target: 1,
        unit: "boolean",
      }),
    );

    await assert.doesNotReject(() => activity.validate());
  });

  it("rejects a boolean activity with target greater than 1", async () => {
    const activity = new ActivityTemplate(
      createValidActivity({
        target: 2,
        unit: "boolean",
      }),
    );

    await assert.rejects(
      () => activity.validate(),
      (error) => {
        assert.ok(error instanceof mongoose.Error.ValidationError);
        assert.ok(error.errors.target);
        assert.match(
          error.errors.target.message,
          /Boolean activities must have a target of exactly 1/,
        );

        return true;
      },
    );
  });

  it("rejects a boolean activity with target 0", async () => {
    const activity = new ActivityTemplate(
      createValidActivity({
        target: 0,
        unit: "boolean",
      }),
    );

    await assert.rejects(
      () => activity.validate(),
      (error) => {
        assert.ok(error instanceof mongoose.Error.ValidationError);
        assert.ok(error.errors.target);

        return true;
      },
    );
  });

  it("accepts a non-boolean activity with a target greater than 1", async () => {
    const activity = new ActivityTemplate(
      createValidActivity({
        target: 30,
        unit: "minutes",
      }),
    );

    await assert.doesNotReject(() => activity.validate());
  });

  it("rejects an unsupported activity unit", async () => {
    const activity = new ActivityTemplate(
      createValidActivity({
        unit: "invalid-unit",
      }),
    );

    await assert.rejects(
      () => activity.validate(),
      (error) => {
        assert.ok(error instanceof mongoose.Error.ValidationError);
        assert.ok(error.errors.unit);

        return true;
      },
    );
  });
});
