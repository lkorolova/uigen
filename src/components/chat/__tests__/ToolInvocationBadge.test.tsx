import { test, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { ToolInvocationBadge } from "../ToolInvocationBadge";
import type { ToolInvocation } from "ai";

afterEach(() => {
  cleanup();
});

// --- str_replace_editor ---

test("shows 'Writing code…' while str_replace_editor is in progress", () => {
  const toolInvocation: ToolInvocation = {
    toolCallId: "1",
    toolName: "str_replace_editor",
    args: {},
    state: "call",
  };

  render(<ToolInvocationBadge toolInvocation={toolInvocation} />);

  expect(screen.getByText("Writing code…")).toBeDefined();
});

test("shows 'Code updated' when str_replace_editor completes", () => {
  const toolInvocation: ToolInvocation = {
    toolCallId: "1",
    toolName: "str_replace_editor",
    args: {},
    state: "result",
    result: "Success",
  };

  render(<ToolInvocationBadge toolInvocation={toolInvocation} />);

  expect(screen.getByText("Code updated")).toBeDefined();
});

// --- file_manager ---

test("shows 'Organizing files…' while file_manager is in progress", () => {
  const toolInvocation: ToolInvocation = {
    toolCallId: "2",
    toolName: "file_manager",
    args: {},
    state: "call",
  };

  render(<ToolInvocationBadge toolInvocation={toolInvocation} />);

  expect(screen.getByText("Organizing files…")).toBeDefined();
});

test("shows 'Files updated' when file_manager completes", () => {
  const toolInvocation: ToolInvocation = {
    toolCallId: "2",
    toolName: "file_manager",
    args: {},
    state: "result",
    result: "renamed",
  };

  render(<ToolInvocationBadge toolInvocation={toolInvocation} />);

  expect(screen.getByText("Files updated")).toBeDefined();
});

// --- unknown tool ---

test("shows 'Working…' for an unknown tool in progress", () => {
  const toolInvocation: ToolInvocation = {
    toolCallId: "3",
    toolName: "unknown_tool",
    args: {},
    state: "call",
  };

  render(<ToolInvocationBadge toolInvocation={toolInvocation} />);

  expect(screen.getByText("Working…")).toBeDefined();
});

test("shows 'Done' for an unknown tool that completes", () => {
  const toolInvocation: ToolInvocation = {
    toolCallId: "3",
    toolName: "unknown_tool",
    args: {},
    state: "result",
    result: {},
  };

  render(<ToolInvocationBadge toolInvocation={toolInvocation} />);

  expect(screen.getByText("Done")).toBeDefined();
});

// --- indicator elements ---

test("renders green dot when done", () => {
  const toolInvocation: ToolInvocation = {
    toolCallId: "4",
    toolName: "str_replace_editor",
    args: {},
    state: "result",
    result: "ok",
  };

  const { container } = render(<ToolInvocationBadge toolInvocation={toolInvocation} />);

  const dot = container.querySelector(".bg-emerald-500");
  expect(dot).toBeTruthy();
});

test("renders spinner when in progress", () => {
  const toolInvocation: ToolInvocation = {
    toolCallId: "4",
    toolName: "str_replace_editor",
    args: {},
    state: "call",
  };

  const { container } = render(<ToolInvocationBadge toolInvocation={toolInvocation} />);

  const spinner = container.querySelector(".animate-spin");
  expect(spinner).toBeTruthy();
});

test("does not render green dot when in progress", () => {
  const toolInvocation: ToolInvocation = {
    toolCallId: "5",
    toolName: "str_replace_editor",
    args: {},
    state: "call",
  };

  const { container } = render(<ToolInvocationBadge toolInvocation={toolInvocation} />);

  expect(container.querySelector(".bg-emerald-500")).toBeNull();
});

test("does not render spinner when done", () => {
  const toolInvocation: ToolInvocation = {
    toolCallId: "5",
    toolName: "str_replace_editor",
    args: {},
    state: "result",
    result: "ok",
  };

  const { container } = render(<ToolInvocationBadge toolInvocation={toolInvocation} />);

  expect(container.querySelector(".animate-spin")).toBeNull();
});
