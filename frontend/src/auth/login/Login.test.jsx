import { describe, expect, it } from "vitest";
import { safeReturnPath } from "./Login";

describe("safeReturnPath", () => {
  it("accepts a root-relative internal path", () => {
    expect(safeReturnPath("/participant/dashboard"))
      .toBe("/participant/dashboard");
  });

  it("accepts the root path", () => {
    expect(safeReturnPath("/")).toBe("/");
  });

  it("preserves query strings and hashes in legacy string paths", () => {
    expect(safeReturnPath("/participant/events?status=open#results"))
      .toBe("/participant/events?status=open#results");
  });

  it("supports React Router location objects", () => {
    expect(
      safeReturnPath({
        pathname: "/participant/events",
        search: "?status=open",
        hash: "#results"
      })
    ).toBe("/participant/events?status=open#results");
  });

  it("supports React Router location objects without search or hash", () => {
    expect(
      safeReturnPath({
        pathname: "/participant/events"
      })
    ).toBe("/participant/events");
  });

  it("rejects absolute external URLs and relative paths", () => {
    expect(safeReturnPath("https://outside.example/path")).toBeNull();
    expect(safeReturnPath("participant/dashboard")).toBeNull();
  });

  it("rejects protocol-relative paths", () => {
    expect(safeReturnPath("//outside.example/path")).toBeNull();
    expect(safeReturnPath("///outside.example/path")).toBeNull();
  });

  it("rejects backslashes", () => {
    expect(safeReturnPath("/\\outside.example/path")).toBeNull();
    expect(safeReturnPath("/events\\details")).toBeNull();
  });

  it("rejects control characters in string paths", () => {
    expect(safeReturnPath("/events\nnext")).toBeNull();
    expect(safeReturnPath("/events\t next")).toBeNull();
  });

  it("rejects unsafe characters in location object fields", () => {
    expect(
      safeReturnPath({
        pathname: "/events",
        search: "?q=hello\u0000"
      })
    ).toBeNull();

    expect(
      safeReturnPath({
        pathname: "/events",
        hash: "#section\\next"
      })
    ).toBeNull();
  });

  it("rejects query or hash separators inside pathname", () => {
    expect(
      safeReturnPath({
        pathname: "/events?status=open"
      })
    ).toBeNull();

    expect(
      safeReturnPath({
        pathname: "/events#results"
      })
    ).toBeNull();
  });

  it("rejects malformed search and hash fields", () => {
    expect(
      safeReturnPath({
        pathname: "/events",
        search: "status=open"
      })
    ).toBeNull();

    expect(
      safeReturnPath({
        pathname: "/events",
        hash: "results"
      })
    ).toBeNull();

    expect(
      safeReturnPath({
        pathname: "/events",
        search: "?status=open#results"
      })
    ).toBeNull();
  });

  it("rejects invalid input types and incomplete objects", () => {
    expect(safeReturnPath(null)).toBeNull();
    expect(safeReturnPath(undefined)).toBeNull();
    expect(safeReturnPath(123)).toBeNull();
    expect(safeReturnPath([])).toBeNull();
    expect(safeReturnPath({ search: "?status=open" })).toBeNull();
  });
});