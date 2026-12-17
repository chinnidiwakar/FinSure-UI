import { describe, expect, it } from "vitest";
import type { PolicyMember } from "./contract";

describe("generated contract", () => {
  it("PolicyMember carries fields the hand-written type dropped", () => {
    const member: PolicyMember = {
      id: "m1",
      policy_id: "p1",
      person_name: "Asha",
      relationship: "spouse",
      linked_person_id: null,
      date_of_birth: null,
      member_type: null,
      individual_sum_insured: "500000",
      coverage_start_date: null,
      coverage_end_date: null,
      notes: null,
    };
    expect(member.coverage_start_date).toBeNull();
  });
});
