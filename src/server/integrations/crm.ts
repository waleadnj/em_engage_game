import { config } from "@/lib/config";

/**
 * The boundary between the game and the institution's CRM. Game code depends on this
 * interface only. Matching, stage updates and engagement summaries are added with the
 * approved Slate connector: see docs/slate-integration-plan.md.
 */
export interface EnrollmentCrmAdapter {
  describeConnection(): { connected: boolean; label: string };
}

class MockEnrollmentCrmAdapter implements EnrollmentCrmAdapter {
  describeConnection() {
    return { connected: false, label: "Not connected" };
  }
}

export function crmAdapter(): EnrollmentCrmAdapter {
  return { mock: new MockEnrollmentCrmAdapter() }[config().CRM_ADAPTER];
}
