export { CheckoutError } from "./error";
export { Contact } from "./state";
export type { Address, ShippingOption, CheckoutState } from "./state";
export { begin, transition, type CheckoutEvent } from "./machine";
