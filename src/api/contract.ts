// Friendly aliases over the generated OpenAPI types.
// Regenerate with `npm run gen:api` after a backend change; never hand-edit
// generated.ts.
import type { components } from "./generated";

export type Schema = components["schemas"];

// Insurance
export type PolicyMember = Schema["PolicyMemberRead"];
export type PolicyDataSource = Schema["PolicyDataSourceRead"];
export type PolicyVerificationEvent = Schema["PolicyVerificationEventRead"];
export type PolicyDocument = Schema["PolicyDocumentRead"];
export type PolicyPremium = Schema["PolicyPremiumRead"];
export type ConsolidatedFieldProvenance = Schema["ConsolidatedFieldProvenance"];
