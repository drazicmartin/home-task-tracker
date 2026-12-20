/// <reference path="../pb_data/types.d.ts" />

// records.task: optional instead of required, so a quest that has already
// been completed can be deleted. With a required relation and no cascade,
// PocketBase refuses to delete any task still referenced by a record; with an
// optional one it clears the reference instead, so the completion history is
// kept (shown as "deleted task") as the delete confirmation promises.
migrate((app) => {
  const records = app.findCollectionByNameOrId("records");
  const field = records.fields.getByName("task");
  field.required = false;
  field.cascadeDelete = false;
  return app.save(records);
}, (app) => {
  const records = app.findCollectionByNameOrId("records");
  const field = records.fields.getByName("task");
  field.required = true;
  return app.save(records);
});
