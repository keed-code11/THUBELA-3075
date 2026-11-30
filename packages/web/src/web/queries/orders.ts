import { orpc } from "../lib/api";
export const checkoutConfig = orpc.orders.config.queryOptions();
export const quoteOrder = orpc.orders.quote.mutationOptions();
export const createOrder = orpc.orders.create.mutationOptions();
export const verifyOrder = orpc.orders.verify.mutationOptions();
export const testOrders = orpc.orders.listAdmin.queryOptions();
export const pendingOrder = orpc.orders.pending.mutationOptions();
