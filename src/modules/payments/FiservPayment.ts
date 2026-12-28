// Package Imports
import { Transaction } from "bc-fiserv-sdk";

// Other Imports
import { IPaymentProvider } from "../../base/contracts/IPaymentProvider";
import { BasePaymentProvider } from "../../base/entity/BasePaymentProvider";
import { Checkout } from "../better-commerce/Checkout";

/**
 * Class {FiservPayment} is a concrete implementation of a payment provider.
 * It provides a set of methods that can be used to interact with the Fiserv (Clover UK) Connect hosted payment page.
 *
 * The BetterCommerce API signs the payment page request and verifies the response with the gateway's shared secret,
 * which never leaves BC. This provider calls the API and uses `bc-fiserv-sdk` to shape its requests and results.
 *
 * @class FiservPayment
 * @extends {BasePaymentProvider}
 * @implements {IPaymentProvider}
 */
export class FiservPayment extends BasePaymentProvider implements IPaymentProvider {

    /**
     * Starts a hosted payment page payment.
     * @param data - `{ orderId }` (order created by convert with the Fiserv payment method) or `{ paymentLink }`
     *               (token of a Commerce Hub payment link); optional `extras: { headers, cookies }`.
     * @returns Where to send the browser (`IFiservHostedPaymentForm`), or an object with error details.
     */
    async initPaymentIntent(data: any): Promise<any> {
        try {
            if (super.initSDK()) {
                if (!data?.orderId && !data?.paymentLink) {
                    throw new Error("orderId or paymentLink is required.");
                }
                const options = { headers: data?.extras?.headers, cookies: data?.extras?.cookies };
                const response = data?.paymentLink
                    ? await Checkout.paymentLinkHostedRequest(data, options)
                    : await Checkout.hostedPaymentRequest(data, options);
                const intentResult = await new Transaction().request(apiResult(response, "The Fiserv payment could not be started."));
                return intentResult;
            }
            return null;
        }
        catch (error: any) {
            return { hasError: true, error: error?.message };
        }
    }


    requestPayment(data: any) {
        throw new Error("Method not implemented.");
    }


    /**
     * Processes the fields Fiserv posted to the storefront return URL: the API verifies and records the payment.
     * @param data - `{ orderId, fields }` with every posted field unchanged; optional `extras: { headers, cookies }`.
     *               `orderId` may be omitted when the payment page echoes it back in the fields.
     * @returns The recorded result (`IFiservPaymentResult`), or an object with error details.
     */
    async getOrderDetails(data: any): Promise<any> {
        try {
            if (super.initSDK()) {
                const fields: Record<string, string> = data?.fields || {};
                const posted = await new Transaction().getDetails(fields);
                const orderId = data?.orderId || posted?.orderId;
                if (!orderId) {
                    throw new Error("The order id for the Fiserv response is required.");
                }
                const response = await Checkout.hostedPaymentResponse({ orderId, fields }, { headers: data?.extras?.headers, cookies: data?.extras?.cookies });
                const orderDetailsResult = await new Transaction().getResult(apiResult(response, "The Fiserv response could not be processed."), fields);
                return orderDetailsResult;
            }
            return null;
        }
        catch (error: any) {
            return { hasError: true, error: error?.message };
        }
    }
}

/**
 * The `result` of a BetterCommerce API response, or an error with the API's message.
 */
const apiResult = (response: any, fallbackMessage: string): any => {
    if (response?.result && response?.success !== false) {
        return response.result;
    }
    // An API error comes back from the fetcher as `{ hasError, error: { status, data } }`.
    const body = response?.error?.data || response?.data || response;
    const message = body?.message || body?.errors?.[0] || fallbackMessage;
    throw new Error(message);
}
