/// <reference path="../pb_data/types.d.ts" />

// meal_plan.note: an optional specification of the planned dish for that one
// day, on top of the base dish from the library. The library keeps a single
// "Tarte" and the plan says "Tarte · tomatoes" one day, "Tarte · leeks" the
// next, without creating a dish per variant. Optional, so existing plans
// need no backfill. Same length limit as a dish name.
migrate((app) => {
  const collection = app.findCollectionByNameOrId("meal_plan");
  collection.fields.add(new Field({
    name: "note",
    type: "text",
    required: false,
    max: 150,
  }));
  app.save(collection);
}, (app) => {
  const collection = app.findCollectionByNameOrId("meal_plan");
  collection.fields.removeByName("note");
  return app.save(collection);
});
