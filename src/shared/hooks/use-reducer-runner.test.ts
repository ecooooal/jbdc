import { act, renderHook } from "@testing-library/react-native";
import { useEffect } from "react";
import { useReducerRunner, type EffectPerformer } from "./use-reducer-runner";

type State = { count: number };
type Event = { type: "increment" } | { type: "reported" };
type Effect = { type: "report" };
type Props = { perform: EffectPerformer<Effect, Event> };

/**
 * The runner's contract: one event produces the state its reducer settles on
 * and every effect it declared is performed. A report's outcome is sent back
 * through the runner, so the test sees whether the next event read the state
 * the previous one produced.
 */
function reducer(state: State, event: Event): { state: State; effects: Effect[] } {
  switch (event.type) {
    case "increment":
      return { state: { count: state.count + 1 }, effects: [{ type: "report" }] };
    case "reported":
      return { state: { count: state.count + 10 }, effects: [] };
  }
}

function runner(perform: EffectPerformer<Effect, Event>) {
  return renderHook(
    ({ perform }: Props) => useReducerRunner(reducer, () => ({ count: 0 }), perform),
    { initialProps: { perform } },
  );
}

test("renders the state the reducer settles on", async () => {
  const { result } = await runner(() => {});

  expect(result.current[0]).toEqual({ count: 0 });

  await act(async () => result.current[1]({ type: "increment" }));

  expect(result.current[0]).toEqual({ count: 1 });
});

test("performs each declared effect, dispatching outcomes against the state just produced", async () => {
  const performed: Effect[] = [];
  const { result } = await runner((effect, dispatch) => {
    performed.push(effect);
    dispatch({ type: "reported" });
  });

  await act(async () => result.current[1]({ type: "increment" }));

  expect(performed).toEqual([{ type: "report" }]);
  // The reported outcome added ten to the incremented state, not to the state
  // the render held before the event. An effect loop that read stale state
  // would settle on ten.
  expect(result.current[0]).toEqual({ count: 11 });
});

test("performs effects that answer after a promise", async () => {
  const { result } = await runner(async (_effect, dispatch) => {
    await Promise.resolve();
    dispatch({ type: "reported" });
  });

  await act(async () => result.current[1]({ type: "increment" }));

  expect(result.current[0]).toEqual({ count: 11 });
});

test("a new performer leaves dispatch unchanged", async () => {
  const { result, rerender } = await runner(() => {});

  const dispatch = result.current[1];

  await rerender({ perform: () => {} });

  expect(result.current[1]).toBe(dispatch);
});

test("the newest performer performs the next effect", async () => {
  const performed: string[] = [];
  const first: EffectPerformer<Effect, Event> = () => performed.push("first");
  const second: EffectPerformer<Effect, Event> = () => performed.push("second");

  const { result, rerender } = await runner(first);

  await rerender({ perform: second });
  await act(async () => result.current[1]({ type: "increment" }));

  expect(performed).toEqual(["second"]);
});

test("a subscription keyed on dispatch survives a new performer", async () => {
  let subscriptions = 0;
  let unsubscriptions = 0;

  function useSubscribingRunner({ perform }: Props) {
    const [state, dispatch] = useReducerRunner(reducer, () => ({ count: 0 }), perform);

    useEffect(() => {
      subscriptions += 1;

      return () => {
        unsubscriptions += 1;
      };
    }, [dispatch]);

    return [state, dispatch] as const;
  }

  const { rerender } = await renderHook(useSubscribingRunner, {
    initialProps: { perform: () => {} },
  });

  await rerender({ perform: () => {} });

  expect(subscriptions).toBe(1);
  expect(unsubscriptions).toBe(0);
});
