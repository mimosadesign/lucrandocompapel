import { describe, expect, it, vi } from "vitest";

// Exercise the actual handler bodies without the transport or database.
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const builder = {
      middleware: () => builder,
      inputValidator: () => builder,
      handler: (handler: unknown) => handler,
    };
    return builder;
  },
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({
  requireSupabaseAuth: {},
}));

import { getAdminMetrics, grantLifetimeAccess, revokeLifetimeAccess } from "./admin.functions";
import { getPaymentSettings, savePaymentSettings } from "./payments.functions";

type Handler = (input: {
  context: { userId?: string; claims: { email: string } };
  data?: unknown;
}) => Promise<unknown>;

async function expectForbidden(fn: unknown, userId?: string, data?: unknown) {
  const handler = fn as Handler;
  try {
    await handler({
      context: {
        ...(userId ? { userId } : {}),
        claims: { email: "mimosavacadesign@gmail.com" },
      },
      ...(data === undefined ? {} : { data }),
    });
    expect.fail("An unauthorized caller reached the protected operation");
  } catch (error) {
    expect(error).toBeInstanceOf(Response);
    if (!(error instanceof Response)) throw error;
    expect(error.status).toBe(403);
  }
}

describe("administrator access cannot be obtained by claiming an email", () => {
  it("rejects another account and missing identity for all admin actions", async () => {
    for (const userId of ["26a05e30-0000-4000-8000-000000000000", undefined]) {
      await expectForbidden(getAdminMetrics, userId);
      await expectForbidden(grantLifetimeAccess, userId, { email: "recipient@example.com", duration: "lifetime" });
      await expectForbidden(revokeLifetimeAccess, userId, { email: "recipient@example.com" });
    }
  });

  it("rejects another account and missing identity for payment settings", async () => {
    for (const userId of ["26a05e30-0000-4000-8000-000000000000", undefined]) {
      await expectForbidden(getPaymentSettings, userId);
      await expectForbidden(savePaymentSettings, userId, { provider: "whatsapp", token: "" });
    }
  });
});