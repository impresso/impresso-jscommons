# Filter label

Status: proposal; implementation has not started.

## Goal

Allow a filter to carry an optional human-readable label through the existing
base64 protobuf serialization of both individual filters and search queries.
The label is metadata for display, not a replacement for `q` or a change to
search semantics.

## Current behavior

- The public `Filter` type and JSON schema have no `label` property.
- `Filter` in `proto/query.proto` uses field numbers 1-5 and reserves 6 and 7.
- `toPbFilter` spreads the input into the generated message, but
  `fromPbFilter` explicitly selects properties; adding a protobuf field alone
  would therefore not return the label to callers.
- `SearchQuery` serializes each filter with the same conversion functions.
- `optimizeFilters` groups filters by type, operator, context and precision,
  and constructs new filter objects. It would currently drop labels even for
  a single filter. `mergeFilters` delegates to `optimizeFilters`.

## Proposed contract

- Add `label?: string` to the public `Filter` type and an optional string
  property to the JSON schema. The label describes the filter as a whole,
  including when `q` contains multiple values.
- Add `optional string label = 8;` to the protobuf `Filter` message. Explicit
  presence distinguishes an absent label from an explicitly empty string.
- Preserve the exact string, including empty strings and Unicode, through
  `protobuf.filter.serialize`/`deserialize` and through filters nested in
  `protobuf.searchQuery.serialize`/`deserialize`. Omit the property when absent.
- Labels do not affect query matching or enum values. No normalization,
  translation, validation beyond string type, or interpretation of label
  content is proposed.

### Optimization decision for review

The existing optimizer can merge filters with different `q` values, so a single
label cannot necessarily describe the merged result. Recommended behavior is
to merge only filters whose labels are identical, including presence: absent
and empty labels are distinct. Preserve the label on the resulting filter.
Unlabeled filters retain their current grouping and output behavior.

This may leave more filters after optimization and can affect downstream
consumers that assume one filter per existing merge key. Confirm this behavior
before implementation; alternatives include dropping conflicting labels or
choosing a label, both of which lose information or can misrepresent a filter.
The same rule would apply to `mergeFilters`.

## Compatibility

- Existing serialized messages have no field 8 and should deserialize without
  a `label` property. Existing filters without labels should retain their
  current serialized bytes and behavior.
- Older protobuf readers can read messages containing the new field as an
  unknown field, but cannot expose the label. In particular, an older version
  of this library converts messages into plain filter objects and discards
  fields it does not explicitly select; deserialize-and-reserialize through
  it can lose labels. Consumers must upgrade to preserve them.
- Do not reuse reserved fields 6 or 7. Field 8 is additive; no filter enum or
  `q` wire type changes are required.

## Implementation outline

1. Add field 8 to `proto/query.proto` and run `npm run compile`.
2. Update the public type, JSON schema and protobuf conversion, preserving
   optional-field presence. Verify both standalone and nested filters.
3. Implement the agreed optimization behavior and cover both public logic
   functions. Update user-facing documentation for the new property and its
   compatibility limitations.
4. Run focused tests, type checking and lint as appropriate, then run
   `npm run build` so the tracked `dist/` output matches the source.

## Acceptance tests

- Round-trip a labeled filter and a search query containing labeled and
  unlabeled filters, including Unicode, an empty label and an absent label.
- Deserialize an existing unlabeled fixture and verify its original serialized
  bytes remain unchanged.
- Verify the JSON schema permits a string label without requiring it and
  rejects non-string labels when validated by a consumer.
- For the recommended optimization policy, test identical labels, different
  labels, absent versus empty labels, and preservation through both
  `optimizeFilters` and `mergeFilters`; retain existing unlabeled behavior.
