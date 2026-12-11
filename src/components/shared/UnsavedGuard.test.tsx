// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { requestLeave } from "@/lib/navigation-guard";
import { useUnsavedGuard } from "./UnsavedGuard";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

function Harness({ onSave }: { onSave: () => boolean | Promise<boolean> }) {
  const guard = useUnsavedGuard({ dirty: true, onSave });
  return guard.ui;
}

/** A promise the test settles by hand. */
function deferred() {
  let settle: (v: boolean) => void = () => {};
  const promise = new Promise<boolean>((r) => {
    settle = r;
  });
  return { promise, settle };
}

const ask = (run: () => void) => act(() => requestLeave(run));

describe("useUnsavedGuard — Save and leave", () => {
  it("waits for an async save, busy meanwhile, and leaves once it succeeds", async () => {
    const save = deferred();
    const left = vi.fn();
    render(<Harness onSave={() => save.promise} />);
    ask(left);
    fireEvent.click(screen.getByRole("button", { name: "Save and leave" }));
    const busy = await screen.findByRole<HTMLButtonElement>("button", { name: "Saving…" });
    expect(busy.disabled).toBe(true);
    expect(
      screen.getByRole<HTMLButtonElement>("button", { name: "Leave without saving" }).disabled,
    ).toBe(true);
    expect(left).not.toHaveBeenCalled();
    await act(async () => save.settle(true));
    // Leaving runs once the browser has stepped back off the guard's history entry.
    await waitFor(() => expect(left).toHaveBeenCalledOnce());
  });

  it("stays, closing the dialog, when the save is refused", async () => {
    const save = deferred();
    const left = vi.fn();
    render(<Harness onSave={() => save.promise} />);
    ask(left);
    fireEvent.click(screen.getByRole("button", { name: "Save and leave" }));
    await act(async () => save.settle(false));
    expect(left).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Save and leave" })).toBeNull();
  });

  it("still takes a synchronous answer", async () => {
    const left = vi.fn();
    render(<Harness onSave={() => true} />);
    ask(left);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save and leave" }));
    });
    await waitFor(() => expect(left).toHaveBeenCalledOnce());
  });
});
