import { orpc } from "../lib/api";
export const checkoutConfig = orpc.orders.config.queryOptions();
export const quoteOrder = orpc.orders.quote.mutationOptions();
export const createOrder = orpc.orders.create.mutationOptions();
export const orderStatus = (id: string) => orpc.orders.verify.queryOptions({ input: { id } });
export const adminOrders = (mode: "test" | "live") =>
  orpc.orders.listAdmin.queryOptions({ input: { mode } });
export const pendingOrder = orpc.orders.pending.mutationOptions();
export const ownOrders = orpc.orders.mine.queryOptions();
export const deliverOrder = orpc.orders.markDelivered.mutationOptions();
export const checkAdminPayment = orpc.orders.checkAdminPayment.mutationOptions();
