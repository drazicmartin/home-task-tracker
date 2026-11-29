/// <reference path="../pb_data/types.d.ts" />

// households.design: the visual design (theme) the whole app uses while this
// household is the active one: the original "arcade" mobile-game look, or one
// of the alternative designs (minimal, luxury, industrial, enchanted...).
// Purely cosmetic, picked by the owner in the household settings (the
// households update rule already limits writes to the owner). Optional: an
// empty / unknown value means "arcade" (sk/src/lib/designs.ts), so existing
// households need no backfill.
migrate((app) => {
  const collection = app.findCollectionByNameOrId("households");
  collection.fields.add(new Field({
    name: "design",
    type: "select",
    required: false,
    maxSelect: 1,
    values: [
      "arcade",
      "minimal",
      "luxury",
      "industrial",
      "enchanted",
      "terminal",
      "cottage",
      "starship",
      "candy",
      "comic",
      "zen",
    ],
  }));
  app.save(collection);
}, (app) => {
  const collection = app.findCollectionByNameOrId("households");
  collection.fields.removeByName("design");
  return app.save(collection);
});
