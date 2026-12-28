import { startTodoistSignIn } from "../../utils/todoistAuth";

export default defineEventHandler(async event => ({ url: await startTodoistSignIn(event) }));
