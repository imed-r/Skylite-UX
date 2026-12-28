import { consola } from "consola";

import { toLoggableError } from "../../utils/errors";
import { finishTodoistSignIn, getTodoistCookieName, takeTodoistAttempt, TODOIST_CALLBACK_PATH } from "../../utils/todoistAuth";
import { connectTodoist } from "../../utils/todoistSync";

function parseNonce(state: unknown) {
  try {
    const { nonce } = JSON.parse(String(state)) as { nonce?: unknown };
    return typeof nonce === "string" && /^[0-9a-f]{64}$/.test(nonce) ? nonce : null;
  }
  catch {
    return null;
  }
}

export default defineEventHandler(async (event) => {
  const { code, state, error } = getQuery(event);
  const back = (problem?: string) =>
    sendRedirect(event, `/connect/todoist${problem ? `?error=${problem}` : ""}`);

  const nonce = parseNonce(state);
  const cookie = nonce && getCookie(event, getTodoistCookieName(nonce));
  const attempt = nonce && cookie ? takeTodoistAttempt(nonce) : null;
  if (nonce && cookie)
    deleteCookie(event, getTodoistCookieName(nonce), { path: TODOIST_CALLBACK_PATH });
  if (error)
    return back(error === "access_denied" ? "cancelled" : "failed");
  if (!attempt)
    return back("expired");
  if (typeof code !== "string" || !code)
    return back("failed");

  try {
    const tokens = await finishTodoistSignIn(code, attempt);
    if (tokens === "read_only")
      return back("read_only");
    await connectTodoist(tokens);
    return back();
  }
  catch (problem) {
    consola.error("Todoist: Sign-in failed:", toLoggableError(problem));
    return back("failed");
  }
});
