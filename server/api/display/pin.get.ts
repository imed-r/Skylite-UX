import { canForgetPin, hasPin } from "../../utils/pin";

export default defineEventHandler(async () => ({ isSet: await hasPin(), canForget: canForgetPin() }));
