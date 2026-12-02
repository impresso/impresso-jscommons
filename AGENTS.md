# Agent guide

Follow the repository's [Copilot instructions](.github/copilot-instructions.md),
including the requirements to regenerate protobuf code and rebuild `dist/`.

## Project map

- `proto/query.proto` defines the wire format; `npm run compile` generates
  `src/generated/proto/`. Do not edit the generated files by hand.
- `src/types/` defines the public TypeScript types; `src/index.ts` exports the
  public API.
- `src/protobuf/index.ts` converts public types to and from protobuf messages
  and base64. Deserialization selects fields explicitly, so additions to the
  protobuf schema also need to be handled in the conversion.
- `src/schema/json/` contains public JSON schemas.
- `src/logic/filter.ts` optimizes and merges filters by constructing new
  objects; account for this when adding filter properties.
- `test/` mirrors the relevant source areas. `dist/` is tracked and consumed
  by dependent projects.

## Verification

Use focused Jest tests where possible, for example
`npm test -- --runInBand test/protobuf/index.test.ts`. Run `npm run typecheck`
and `npm run lint` as appropriate. After source changes, run `npm run build`;
after protobuf schema changes, run `npm run compile` first.

Proposals under `docs/specs/` are not necessarily implemented or approved;
check their status before treating them as current behavior.
