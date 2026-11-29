/// <reference path="../pb_data/types.d.ts" />

// households.admins: members the owner has given admin rights to. An admin can
// do everything the owner can in the household settings (rename it, change its
// type, design, timeline length and meal slots, remove members), except:
//   - granting / revoking admin rights and handing over ownership — the update
//     rule refuses any request from an admin that touches `owner` or `admins`
//     (PocketBase resolves the `admins+` / `admins-` modifiers to `admins`
//     before the rule is checked, so those are covered too);
//   - deleting the household (deleteRule stays owner-only);
//   - removing the owner.
// A multi-relation on the household rather than a flag on household_members,
// so each rule checks "is the requester in this household's admins" directly
// instead of having to correlate two conditions on the same membership row.
// Note: the rules must say `admins.id ?= @request.auth.id` — on PocketBase
// 0.39 the shorter `admins ?= @request.auth.id` never matches.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");

  const households = app.findCollectionByNameOrId("households");
  households.fields.add(new Field({
    name: "admins",
    type: "relation",
    required: false,
    collectionId: users.id,
    cascadeDelete: false,
    maxSelect: 999,
  }));
  households.updateRule =
    "owner = @request.auth.id || (" +
    "admins.id ?= @request.auth.id && " +
    "@request.body.owner:isset = false && " +
    "@request.body.admins:isset = false)";
  app.save(households);

  const householdMembers = app.findCollectionByNameOrId("household_members");
  householdMembers.deleteRule =
    "user = @request.auth.id || " +
    "household.owner = @request.auth.id || " +
    "(household.admins.id ?= @request.auth.id && user != household.owner)";
  return app.save(householdMembers);
}, (app) => {
  const householdMembers = app.findCollectionByNameOrId("household_members");
  householdMembers.deleteRule = "user = @request.auth.id || household.owner = @request.auth.id";
  app.save(householdMembers);

  const households = app.findCollectionByNameOrId("households");
  households.updateRule = "owner = @request.auth.id";
  households.fields.removeByName("admins");
  return app.save(households);
});
