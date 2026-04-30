// @vitest-environment node
import { test, expect, vi, beforeEach } from "vitest";
import { SignJWT, jwtVerify } from "jose";
import { createSession, getSession, deleteSession, verifySession } from "@/lib/auth";
import { NextRequest } from "next/server";

vi.mock("server-only", () => ({}));

const mockSet = vi.hoisted(() => vi.fn());
const mockGet = vi.hoisted(() => vi.fn());
const mockDelete = vi.hoisted(() => vi.fn());

vi.mock("next/headers", () => ({
  cookies: vi.fn().mockResolvedValue({
    set: mockSet,
    get: mockGet,
    delete: mockDelete,
  }),
}));

const JWT_SECRET = new TextEncoder().encode("development-secret-key");

async function makeToken(payload: object, secret = JWT_SECRET) {
  return new SignJWT(payload as Record<string, unknown>)
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("7d")
    .setIssuedAt()
    .sign(secret);
}

beforeEach(() => {
  mockSet.mockClear();
  mockGet.mockClear();
  mockDelete.mockClear();
});

// --- createSession: cookie options ---

test("sets the auth-token cookie", async () => {
  await createSession("user-1", "test@example.com");
  expect(mockSet).toHaveBeenCalledOnce();
  const [name] = mockSet.mock.calls[0];
  expect(name).toBe("auth-token");
});

test("sets httpOnly: true", async () => {
  await createSession("user-1", "test@example.com");
  const [, , options] = mockSet.mock.calls[0];
  expect(options.httpOnly).toBe(true);
});

test("sets sameSite: lax", async () => {
  await createSession("user-1", "test@example.com");
  const [, , options] = mockSet.mock.calls[0];
  expect(options.sameSite).toBe("lax");
});

test("sets path: /", async () => {
  await createSession("user-1", "test@example.com");
  const [, , options] = mockSet.mock.calls[0];
  expect(options.path).toBe("/");
});

test("sets secure: false outside production", async () => {
  await createSession("user-1", "test@example.com");
  const [, , options] = mockSet.mock.calls[0];
  expect(options.secure).toBe(false);
});

test("sets secure: true in production", async () => {
  vi.stubEnv("NODE_ENV", "production");
  await createSession("user-1", "test@example.com");
  const [, , options] = mockSet.mock.calls[0];
  expect(options.secure).toBe(true);
  vi.unstubAllEnvs();
});

test("cookie expires in ~7 days", async () => {
  const before = Date.now();
  await createSession("user-1", "test@example.com");
  const after = Date.now();
  const [, , options] = mockSet.mock.calls[0];
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  expect(options.expires.getTime()).toBeGreaterThanOrEqual(before + sevenDaysMs);
  expect(options.expires.getTime()).toBeLessThanOrEqual(after + sevenDaysMs);
});

// --- createSession: JWT payload ---

test("JWT payload contains the correct userId", async () => {
  await createSession("user-42", "test@example.com");
  const [, token] = mockSet.mock.calls[0];
  const { payload } = await jwtVerify(token, JWT_SECRET);
  expect(payload.userId).toBe("user-42");
});

test("JWT payload contains the correct email", async () => {
  await createSession("user-1", "hello@example.com");
  const [, token] = mockSet.mock.calls[0];
  const { payload } = await jwtVerify(token, JWT_SECRET);
  expect(payload.email).toBe("hello@example.com");
});

test("JWT payload expiresAt is ~7 days from now", async () => {
  const before = Date.now();
  await createSession("user-1", "test@example.com");
  const after = Date.now();
  const [, token] = mockSet.mock.calls[0];
  const { payload } = await jwtVerify(token, JWT_SECRET);
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  const expiresAtMs = new Date(payload.expiresAt as string).getTime();
  expect(expiresAtMs).toBeGreaterThanOrEqual(before + sevenDaysMs);
  expect(expiresAtMs).toBeLessThanOrEqual(after + sevenDaysMs);
});

test("JWT is signed and verifiable with the default secret", async () => {
  await createSession("user-1", "test@example.com");
  const [, token] = mockSet.mock.calls[0];
  await expect(jwtVerify(token, JWT_SECRET)).resolves.toBeDefined();
});

test("JWT is not verifiable with a different secret", async () => {
  await createSession("user-1", "test@example.com");
  const [, token] = mockSet.mock.calls[0];
  const wrongSecret = new TextEncoder().encode("wrong-secret");
  await expect(jwtVerify(token, wrongSecret)).rejects.toThrow();
});

// --- getSession ---

test("getSession returns null when no cookie is set", async () => {
  mockGet.mockReturnValue(undefined);
  const session = await getSession();
  expect(session).toBeNull();
});

test("getSession returns the session payload for a valid token", async () => {
  const token = await makeToken({
    userId: "user-1",
    email: "test@example.com",
    expiresAt: new Date().toISOString(),
  });
  mockGet.mockReturnValue({ value: token });

  const session = await getSession();
  expect(session).not.toBeNull();
  expect(session?.userId).toBe("user-1");
  expect(session?.email).toBe("test@example.com");
});

test("getSession returns null for a tampered token", async () => {
  mockGet.mockReturnValue({ value: "not.a.valid.jwt" });
  const session = await getSession();
  expect(session).toBeNull();
});

test("getSession returns null for a token signed with the wrong secret", async () => {
  const wrongSecret = new TextEncoder().encode("wrong-secret");
  const token = await makeToken({ userId: "user-1", email: "x@x.com" }, wrongSecret);
  mockGet.mockReturnValue({ value: token });
  const session = await getSession();
  expect(session).toBeNull();
});

// --- deleteSession ---

test("deleteSession deletes the auth-token cookie", async () => {
  await deleteSession();
  expect(mockDelete).toHaveBeenCalledOnce();
  expect(mockDelete).toHaveBeenCalledWith("auth-token");
});

// --- verifySession ---

function makeRequest(token?: string) {
  const url = "http://localhost/api/test";
  const headers: HeadersInit = token
    ? { cookie: `auth-token=${token}` }
    : {};
  return new NextRequest(url, { headers });
}

test("verifySession returns null when request has no cookie", async () => {
  const request = makeRequest();
  const session = await verifySession(request);
  expect(session).toBeNull();
});

test("verifySession returns the session payload for a valid token", async () => {
  const token = await makeToken({
    userId: "user-99",
    email: "verify@example.com",
    expiresAt: new Date().toISOString(),
  });
  const request = makeRequest(token);
  const session = await verifySession(request);
  expect(session).not.toBeNull();
  expect(session?.userId).toBe("user-99");
  expect(session?.email).toBe("verify@example.com");
});

test("verifySession returns null for a tampered token", async () => {
  const request = makeRequest("bad.token.value");
  const session = await verifySession(request);
  expect(session).toBeNull();
});

test("verifySession returns null for a token signed with the wrong secret", async () => {
  const wrongSecret = new TextEncoder().encode("wrong-secret");
  const token = await makeToken({ userId: "u", email: "a@b.com" }, wrongSecret);
  const request = makeRequest(token);
  const session = await verifySession(request);
  expect(session).toBeNull();
});
