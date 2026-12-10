/* The AI credits endpoints (PRD §18). GET /credits is in api-handoff (Grove Guide); checkout,
   confirm and history are shapes from the swagger only (docs/backend-tasks.md B22). */

import { httpClient } from "@/lib/http";

export interface MyCreditsDto {
  freeCredits: number;
  purchasedCredits: number;
  balance: number;
  nextRefillOn: string;
  freeCreditsPerMonth: number;
  questionCost: number;
  appointmentListCost: number;
  isLow: boolean;
  packs: { id: string; name: string | null; credits: number; price: number }[] | null;
}

export interface PurchaseDto {
  id: string;
  packName: string | null;
  credits: number;
  amount: number;
  tax: number | null;
  receiptNumber: string | null;
  status: string | null;
  paidAt: string;
}

export interface PurchaseStatusDto {
  purchaseId: string;
  status: string | null;
  credits: number;
  balance: number;
  message: string | null;
}

export const creditsApi = {
  mine: () => httpClient.get<MyCreditsDto>("/credits"),
  purchases: () => httpClient.get<PurchaseDto[]>("/credits/purchases"),
  /** POST /credits/checkout → the Stripe-hosted page to send the member to. */
  checkout: (packId: string) =>
    httpClient.post<{ purchaseId: string; checkoutUrl: string | null }>("/credits/checkout", {
      packId,
    }),
  /** After Stripe: whether the payment went through, and the balance it left. */
  confirm: (purchaseId: string) =>
    httpClient.post<PurchaseStatusDto>(`/credits/purchases/${purchaseId}/confirm`),
};
