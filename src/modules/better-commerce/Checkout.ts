import { Api } from "./api";
import { RequestMethod } from "../../constants/enums/RequestMethod";

/**
 * Class {Checkout} contains methods that can be used to interact with the Checkout 
 * module on the CommerceHub platform.
 * 
 * The methods in this class can be used to convert a basket into an order, 
 * update the payment response for a given order, and more.
 */
export class Checkout {

    
    /**
     * Converts a basket into an order on the CommerceHub platform.
     * API Reference - https://api20.bettercommerce.io/swagger/ui/index#!/Checkout/CheckoutConvertBasket
     * @param data - The data which contains the basket id
     * @param {Object} options - The options object that contains headers and cookies
     * @returns The order details response from the CommerceHub platform
     */
    static async convertOrder(data: any, { headers, cookies }: any): Promise<any> {
        console.log("createOrderInput", { ...data, ...{ headers, cookies } });
        const createOrderResult = await Api.call(`api/v2/commerce/checkout/${data?.basketId}/convert`, RequestMethod.POST, data, headers, cookies);
        console.log("createOrderResult", createOrderResult);
        return createOrderResult;
    }

    
    /**
     * Updates the payment response in the database based on the payment response data.
     * API Reference - https://api20.bettercommerce.io/swagger/ui/index#!/Checkout/CheckoutUpdatePaymentResponse
     * @param data - The data which contains the payment response data
     * @param {Object} options - The options object that contains headers and cookies
     * @returns The payment response result from the CommerceHub platform
     */
    static async updatePaymentResponse(data: any, { headers, cookies }: any): Promise<any> {
        console.log("paymentResponseInput", { ...data, ...{ headers, cookies } });
        const { model: paymentResponsePayload } = data;
        const paymentResponseResult = await Api.call(`api/v2/commerce/checkout/${data?.orderId}/payment-response`, RequestMethod.PUT, paymentResponsePayload, headers, cookies);
        return paymentResponseResult;
    }

    /**
     * Starts a hosted payment page payment (e.g. Fiserv Connect) for an order's outstanding balance. The API signs
     * the request with the gateway's shared secret, which never leaves BC; return addresses come from the payment
     * method settings (Return Url / Cancel Url).
     * API Reference - https://api20.bettercommerce.io/swagger/ui/index#!/Checkout
     * @param data - The data which contains the order id (`orderId`)
     * @param {Object} options - The options object that contains headers and cookies
     * @returns The signed hosted payment request (`HostedPaymentFormModel`) response from the CommerceHub platform
     */
    static async hostedPaymentRequest(data: any, { headers, cookies }: any = {}): Promise<any> {
        return await Api.call(`api/v2/commerce/checkout/${encodeURIComponent(data?.orderId)}/payment/hosted-request`, RequestMethod.POST, {}, headers, cookies);
    }

    /**
     * Starts a hosted payment page payment for an order payment link (emailed from Commerce Hub).
     * Fails when the link is unknown, expired, used, or the order is already paid.
     * API Reference - https://api20.bettercommerce.io/swagger/ui/index#!/Checkout
     * @param data - The data which contains the payment link token (`paymentLink`, last segment of the emailed URL)
     * @param {Object} options - The options object that contains headers and cookies
     * @returns The signed hosted payment request (`HostedPaymentFormModel`) response from the CommerceHub platform
     */
    static async paymentLinkHostedRequest(data: any, { headers, cookies }: any = {}): Promise<any> {
        return await Api.call(`api/v2/commerce/checkout/payment-link/${encodeURIComponent(data?.paymentLink)}/hosted-request`, RequestMethod.POST, {}, headers, cookies);
    }

    /**
     * Processes the result the payment page posted to the storefront return URL (success or fail). The API verifies
     * the response hash, checks the order number and amount, and records the payment. Safe to call twice.
     * API Reference - https://api20.bettercommerce.io/swagger/ui/index#!/Checkout
     * @param data - The data which contains the order id (`orderId`) and every posted form field, unchanged (`fields`)
     * @param {Object} options - The options object that contains headers and cookies
     * @returns The hosted payment result (`HostedPaymentResultModel`) response from the CommerceHub platform
     */
    static async hostedPaymentResponse(data: any, { headers, cookies }: any = {}): Promise<any> {
        return await Api.call(`api/v2/commerce/checkout/${encodeURIComponent(data?.orderId)}/payment/hosted-response`, RequestMethod.POST, { fields: data?.fields || {} }, headers, cookies);
    }

    /**
     * Validates an order payment link (the token from the emailed link): order number and amount only.
     * The API returns 404 when the link is unknown, expired, already used, or the order has been paid / cancelled.
     * API Reference - https://api20.bettercommerce.io/swagger/ui/index#!/Order
     * @param data - The data which contains the payment link token (`paymentLink`)
     * @param {Object} options - The options object that contains headers and cookies
     * @returns The payment link (`OrderPaymentLinkModel`) response from the CommerceHub platform
     */
    static async validatePaymentLink(data: any, { headers, cookies }: any = {}): Promise<any> {
        return await Api.call(`api/v2/commerce/order/${encodeURIComponent(data?.paymentLink)}/validate-paymentlink`, RequestMethod.GET, undefined, headers, cookies);
    }
}