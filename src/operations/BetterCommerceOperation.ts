// Model Imports
import { IPaymentProcessingData } from "../models/better-commerce/IPaymentProcessingData";
import { IPaymentHookProcessingData } from "../models/better-commerce/IPaymentHookProcessingData";

// Other Imports
import { Logger } from "../modules/better-commerce/Logger";
import { B2B } from "../modules/better-commerce/B2B";
import { Order } from "../modules/better-commerce/Order";
import { PaymentMethod } from "../modules/better-commerce/PaymentMethod";
import { PayPalPayment } from "../modules/payments/PayPalPayment";
import { CheckoutPayment } from "../modules/payments/CheckoutPayment";
import { Checkout } from "../modules/better-commerce/Checkout";
import { Defaults, PaymentTransactionStatus } from "../constants/constants";
import { ICommerceProvider } from "../base/contracts/ICommerceProvider";
import { BCEnvironment } from "../base/config/BCEnvironment";
import { OmniCapital, PaymentStatus } from "../constants/enums/PaymentStatus";
import { PaymentMethodType } from "../constants/enums/PaymentMethodType";
import { Checkout as CheckoutGateway, Klarna as KlarnaGateway, PayPal as PayPalGateway, Stripe as StripeGateway, ClearPay as ClearPayGateway, OmniCapital as OmniCapitalGateway, Nuvei as NuveiGateway } from "../constants/enums/PaymentStatus";
import { StripePayment } from "../modules/payments/StripePayment";
import { OrderStatus } from "../constants/enums/OrderStatus";
import { KlarnaPayment } from "../modules/payments/KlarnaPayment";
import { ClearPayPayment } from "../modules/payments/ClearPayPament";
import { IPaymentInfo } from "../models/better-commerce/IPaymentInfo";
import { PaymentMethodTypeId, PaymentSelectionType } from "../constants";
import { matchStrings, tryParseJson } from "../utils/parse-util";
import { getAuthCode, getCardBrand, getCardIssuer, getCardType, getIsSavePSPInfo, getOrderNo, getPSPGatewayInfo, getPSPInfo, getPSPResponseMsg, getPaymentIdentifier, getPaymentNo, getPaymentTransactionOrderId, getPaymentTransactionStatus, getSignature } from "../utils/payment-util";
import { OmniCapitalPayment } from "../modules/payments/OmniCapitalPayment";
import { NuveiPayment } from "../modules/payments/NuveiPayment";
import { DEBUG_LOGGING_ENABLED } from "../constants/constants";
import { GiftCard } from "../modules/better-commerce/GiftCard";
import { Guid } from "../types/guid";
import { Basket } from "../modules/better-commerce/Basket";
import { Config } from "../modules/better-commerce/Config";

/**
 * Class {BetterCommerceOperation} is the main entry point for all the operations related to BetterCommerce.
 * It contains methods for getting order details, creating orders, updating orders, getting payment methods, processing payments and more.
 * @implements {ICommerceProvider}
 */
export class BetterCommerceOperation implements ICommerceProvider {

    /**
     * Retrieves the company details by user id. This method is used to get the company details which is linked to the user
     * API Reference - https://api20.bettercommerce.io/swagger/ui/index#!/B2B/B2BGetCompanyDetailByUserId
     * @param data - The data which contains the user id
     * @returns The company details
     */
    async getCompanyDetails(data: any) {
        const companyDetailsResult = await B2B.getCompanyDetailsByUserId(data, { headers: data?.extras?.headers, cookies: data?.extras?.cookies });
        return companyDetailsResult;
    }

    /**
     * Converts a basket into an order on the CommerceHub platform.
     * API Reference - https://api20.bettercommerce.io/swagger/ui/index#!/Checkout/CheckoutConvertBasket
     * @param data - The data which contains the basket id
     * @returns The order details response from the CommerceHub platform
     */
    async convertOrder(data: any): Promise<any> {
        const createOrderResult = await Checkout.convertOrder(data, { headers: data?.extras?.headers, cookies: data?.extras?.cookies });
        return createOrderResult;
    }

    /**
     * Validates an order payment link (emailed from Commerce Hub) for a "pay for your order" page: order number
     * and amount only. The API returns 404 when the link is unknown, expired, used, or the order is paid / cancelled.
     * API Reference - https://api20.bettercommerce.io/swagger/ui/index#!/Order
     * @param data - The data which contains the payment link token (`paymentLink`)
     * @returns The payment link (`IFiservPaymentLink`) response from the CommerceHub platform
     */
    async validatePaymentLink(data: any): Promise<any> {
        const paymentLinkResult = await Checkout.validatePaymentLink(data, { headers: data?.extras?.headers, cookies: data?.extras?.cookies });
        return paymentLinkResult;
    }


    /**
     * Processes a payment based on the provided payment data.
     * 
     * This method handles different payment gateways, including PayPal, Checkout,
     * Stripe, Klarna, and ClearPay. It retrieves payment method details, constructs
     * the order model with payment information, and updates the payment response.
     * The method also handles Cash on Delivery (COD) orders and different payment
     * statuses such as authorized, paid, declined, and pending.
     * 
     * @param data - The payment processing data, including order details, payment
     * method, extras, and more.
     * @returns A promise that resolves to the payment status or an error object
     * if an error occurs during the payment process.
     */
    async processPayment(data: IPaymentProcessingData): Promise<any> {
        try {
            const getPaymentInfoPayload = (paymentInfo: IPaymentInfo) => {

                /* ******
                    Info
                   ******
                   paymentInfo1 is for [pspInformation[]
                   paymentInfo2 is for [paymentIdentifier]
                   paymentInfo3 is for gateway type i.e. Billdesk, Razorpay, etc
                   paymentInfo4 is for [cardType]
                   paymentInfo5 is for [cardIssuer]
                   paymentInfo6 is for [cardBrand]
                   paymentInfo7 is for [chequeNumber]
                   paymentInfo8 is untilized
                */

                let info: any = {}
                if (paymentInfo?.paymentInfo1) {
                    info = { ...info, paymentInfo1: paymentInfo?.paymentInfo1 }
                }
                if (paymentInfo?.paymentInfo2) {
                    info = { ...info, paymentInfo2: paymentInfo?.paymentInfo2 }
                }
                if (paymentInfo?.paymentInfo3) {
                    info = { ...info, paymentInfo3: paymentInfo?.paymentInfo3 }
                }
                if (paymentInfo?.paymentInfo4) {
                    info = { ...info, paymentInfo4: paymentInfo?.paymentInfo4 }
                }
                if (paymentInfo?.paymentInfo5) {
                    info = { ...info, paymentInfo5: paymentInfo?.paymentInfo5 }
                }
                if (paymentInfo?.paymentInfo6) {
                    info = { ...info, paymentInfo6: paymentInfo?.paymentInfo6 }
                }
                if (paymentInfo?.paymentInfo7) {
                    info = { ...info, paymentInfo7: paymentInfo?.paymentInfo7 }
                }
                if (paymentInfo?.paymentInfo8) {
                    info = { ...info, paymentInfo8: paymentInfo?.paymentInfo8 }
                }
                return info
            }

            let orderModel: any;
            const isCancelled = data?.extras?.isCancelled ?? false;
            const gateway = data?.extras?.gateway || Defaults.String.Value;
            let paymentType = data?.extras?.paymentType || PaymentSelectionType.FULL; // Default value is FULL
            let partialAmount = data?.extras?.partialAmount || Defaults.Int.Value; // Default value is 0
            let loyaltyPointsPaymentResponse: any = {}

            if (gateway) {
                let paymentGatewayOrderTxnId = "";

                // For PayPal, Checkout, Stripe, Klarna & ClearPay
                if (gateway?.toLowerCase() === PaymentMethodType.PAYPAL?.toLowerCase() || gateway?.toLowerCase() === PaymentMethodType.CHECKOUT?.toLowerCase() || gateway?.toLowerCase() === PaymentMethodType.STRIPE?.toLowerCase() || gateway?.toLowerCase() === PaymentMethodType.KLARNA?.toLowerCase() || gateway?.toLowerCase() === PaymentMethodType.CLEAR_PAY?.toLowerCase() || gateway?.toLowerCase() === PaymentMethodType.OMNICAPITAL?.toLowerCase()) {
                    // For PayPal, Checkout, Stripe, Klarna & ClearPay, the order id is the payment gateway order txn id
                    paymentGatewayOrderTxnId = data?.extras?.orderId;
                } else if (gateway?.toLowerCase() === PaymentMethodType.NUVEI?.toLowerCase() || gateway?.toLowerCase() === PaymentMethodType.NUVEI_GOOGLE_PAY?.toLowerCase() || gateway?.toLowerCase() === PaymentMethodType.NUVEI_APPLE_PAY?.toLowerCase() || gateway?.toLowerCase() === PaymentMethodType.NUVEI_PAY_BY_BANK?.toLowerCase()) {
                    paymentGatewayOrderTxnId = data?.extras?.token; // data?.extras?.orderId;
                }

                // Get payment method
                const paymentMethod = await this.getPaymentMethod(gateway, { headers: data?.extras?.headers, cookies: data?.extras?.cookies });

                // If payment method is found
                if (paymentMethod) {
                    // Get additional service charge
                    const additionalServiceCharge = paymentMethod?.settings?.length
                        ? paymentMethod?.settings?.find((x: any) => x?.key === "AdditionalServiceCharge")?.value || "0"
                        : "0";

                    const { isCOD, orderId, txnOrderId, bankOfferDetails } = data;

                    // Get order details
                    const { result: orderResult }: any = await Order.get(orderId, { headers: data?.extras?.headers, cookies: data?.extras?.cookies });
                    const { headers, cookies, ...rest } = data?.extras;

                    // If order is found    
                    if (orderResult) {
                        let paymentStatus: any;

                        // Get order amount
                        const orderAmount = orderResult?.grandTotal?.raw?.withTax || 0;

                        // Get amount to be paid
                        let amountToBePaid = (paymentType === PaymentSelectionType.FULL) ? orderAmount : partialAmount;
                        //console.log({ gateway, paymentType, orderAmount, partialAmount })

                        // If this is COD order.
                        if (isCOD) {
                            let paymentInfo9 = 0
                            let isLastPartialPayment = false
                            if (paymentType === PaymentSelectionType.PARTIAL) {
                                const payments = orderResult?.payments || [];
                                const orderPayments = payments?.filter((x: any) => x?.isPartialPaymentEnabled && x?.orderAmount == orderAmount) || [];
                                const totalPartiallyPaidAmount = orderPayments?.reduce((sum: any, x: any) => sum + x.paidAmount, 0) || 0;
                                console.log('totalPartiallyPaidAmount', totalPartiallyPaidAmount)

                                if (totalPartiallyPaidAmount > 0) {
                                    isLastPartialPayment = ((totalPartiallyPaidAmount + partialAmount) === orderAmount)
                                }
                                paymentInfo9 = !isLastPartialPayment ? partialAmount : orderAmount
                            }


                            orderModel = {
                                id: txnOrderId?.split('-')[1],
                                cardNo: null,
                                orderNo: parseInt(txnOrderId?.split('-')[0]),
                                orderAmount: orderAmount,
                                paidAmount: 0.0, //amountToBePaid === orderAmount ? 0.0 : amountToBePaid,
                                balanceAmount: orderAmount, //!isLastPartialPayment ? (amountToBePaid === orderAmount ? orderAmount : (orderAmount - amountToBePaid)) : 0.0,
                                isValid: true,
                                status: !isCancelled ? PaymentStatus.AUTHORIZED : PaymentStatus.DECLINED,
                                authCode: null,
                                issuerUrl: null,
                                paRequest: null,
                                pspSessionCookie: null,
                                pspResponseCode: null,
                                pspResponseMessage: null,
                                paymentGatewayId: paymentMethod?.id,
                                paymentGateway: paymentMethod?.systemName,
                                token: null,
                                payerId: null,
                                cvcResult: null,
                                avsResult: null,
                                secure3DResult: null,
                                cardHolderName: null,
                                issuerCountry: null,
                                info1: '',
                                fraudScore: null,
                                paymentMethod: gateway,
                                cardType: null,
                                operatorId: null,
                                refStoreId: null,
                                tillNumber: null,
                                externalRefNo: null,
                                expiryYear: null,
                                expiryMonth: null,
                                isMoto: true,
                                upFrontPayment: false,
                                upFrontAmount: '0.00',
                                upFrontTerm: '76245369',
                                isPrePaid: false,
                                additionalServiceCharge: additionalServiceCharge,
                                ...{ ...getPaymentInfoPayload(data?.extras?.paymentInfo), paymentInfo9 },
                            };
                            paymentStatus = {
                                statusId: PaymentStatus.AUTHORIZED,
                            }
                        } else {

                            if (gateway?.toLowerCase() === PaymentMethodType.ACCOUNT_CREDIT?.toLowerCase() || gateway?.toLowerCase() === PaymentMethodType.WALLET?.toLowerCase() || gateway?.toLowerCase() === PaymentMethodType.GIFT_CARD?.toLowerCase()) {
                                paymentStatus = { statusId: PaymentStatus.PAID, purchaseAmount: orderAmount }
                            } else if (gateway?.toLowerCase() === PaymentMethodType.CHEQUE?.toLowerCase()) {
                                paymentStatus = { statusId: PaymentStatus.AUTHORIZED, purchaseAmount: orderAmount }
                            } else if (gateway?.toLowerCase() === PaymentMethodType.OMNICAPITAL?.toLowerCase()) {
                                const apiPaymentStatus = await this.getPaymentStatus(gateway, paymentGatewayOrderTxnId);
                                paymentStatus = { statusId: apiPaymentStatus.statusId, purchaseAmount: apiPaymentStatus.purchaseAmount /*orderAmount*/ }
                            } else {

                                // Call gateway specific SDK API to get the order/payment status.
                                paymentStatus = await this.getPaymentStatus(gateway, paymentGatewayOrderTxnId);
                                paymentType = paymentStatus?.paymentType;
                                partialAmount = paymentStatus?.partialAmount;
                                amountToBePaid = (paymentType === PaymentSelectionType.FULL) ? orderAmount : partialAmount;
                            }

                            /**************** This block is for partial payments only (STARTS) ****************/
                            let paymentInfo9 = 0
                            let isLastPartialPayment = false
                            let isPartialPaymentEnabled = (paymentType === PaymentSelectionType.PARTIAL)

                            // For partial payment, re-evaluate the payment status.
                            // Except for COD & Cheque, all other payment methods support partial payments.
                            if (![PaymentMethodType.COD?.toLowerCase(), PaymentMethodType.CHEQUE?.toLowerCase()].includes(gateway?.toLowerCase())) {

                                // Get all payments for this order.
                                const payments = orderResult?.payments || [];

                                // Get all partial payments for this order.
                                const orderPayments = payments?.filter((x: any) => x?.isPartialPaymentEnabled && x?.orderAmount == orderAmount) || [];

                                // Calculate the total partially paid amount for this order (from recorded payments).
                                let totalPartiallyPaidAmount = orderPayments?.reduce((sum: any, x: any) => sum + x.paidAmount, 0) || 0;

                                // Preserve the original value (without loyalty) for handleLoyaltyPointsPayment
                                const totalPartiallyPaidAmountWithoutLoyalty = totalPartiallyPaidAmount;

                                // Check for loyalty value in basket that hasn't been recorded as a payment yet
                                let basketLoyaltyValue = 0
                                try {
                                    const basketId = data?.extras?.cookies?.basketId
                                    if (basketId) {
                                        const { result: basket } = await Basket.get({ basketId }, { headers: data?.extras?.headers, cookies: data?.extras?.cookies })
                                        if (basket?.id !== Guid.empty && basket?.loyaltyValue > 0) {
                                            // Check if loyalty payment is already recorded in order payments
                                            const loyaltyPaymentRecorded = payments?.some((p: any) =>
                                                p?.pspSessionCookie?.includes('loyaltyPoints') ||
                                                p?.pspSessionCookie?.includes('loyaltyValue')
                                            )
                                            if (!loyaltyPaymentRecorded) {
                                                basketLoyaltyValue = basket.loyaltyValue
                                                totalPartiallyPaidAmount += basketLoyaltyValue
                                            }
                                        }
                                    }
                                } catch (e) {
                                    // Ignore basket fetch errors - proceed with recorded payments only
                                }


                                // Is this a partial payment?
                                let isPartialPayment = (paymentType === PaymentSelectionType.PARTIAL)

                                // If payment type is FULL and there are any partial payments, then it is next partial payment.
                                if (paymentType === PaymentSelectionType.FULL && totalPartiallyPaidAmount > 0) {

                                    // This is a partial payment.
                                    isPartialPayment = true
                                    isPartialPaymentEnabled = true

                                    // Calculate the partial amount.
                                    partialAmount = orderAmount - totalPartiallyPaidAmount
                                    amountToBePaid = partialAmount
                                }

                                // If this is a partial payment.
                                if (isPartialPayment) {

                                    // Always set paymentInfo9 to partial amount.
                                    paymentInfo9 = partialAmount
                                    // If there are any partial payments, check if the total paid amount is equal to the order amount.
                                    if (totalPartiallyPaidAmount > 0) {

                                        isLastPartialPayment = ((totalPartiallyPaidAmount + partialAmount) === orderAmount)
                                        paymentStatus = {

                                            // If the [total partially paid + current partial amount] is equal to the order amount, then the payment status is PAID.
                                            statusId: isLastPartialPayment ? PaymentStatus.PAID : PaymentStatus.PENDING,
                                            purchaseAmount: amountToBePaid,
                                            paymentInfo: paymentStatus?.paymentInfo || null
                                        }
                                    } else {
                                        paymentStatus = {
                                            statusId: PaymentStatus.PENDING,
                                            purchaseAmount: amountToBePaid,
                                            paymentInfo: paymentStatus?.paymentInfo || null
                                        }
                                    }
                                }

                                if (!isPartialPaymentEnabled || (isPartialPaymentEnabled && isLastPartialPayment)) {
                                    // Pass totalPartiallyPaidAmountWithoutLoyalty to avoid double-counting loyalty value
                                    loyaltyPointsPaymentResponse = await this.handleLoyaltyPointsPayment(isPartialPayment, orderAmount, data?.extras, totalPartiallyPaidAmountWithoutLoyalty)
                                }
                            }

                            const isLoyaltyPointsPayment = (loyaltyPointsPaymentResponse?.id && loyaltyPointsPaymentResponse?.id !== Guid.empty)
                            if (isLoyaltyPointsPayment) {
                                isPartialPaymentEnabled = true
                                // Only set paymentInfo9 if it wasn't already set by the partial payment block
                                if (paymentInfo9 === 0) {
                                    paymentInfo9 = !isCancelled ? amountToBePaid : 0
                                }
                            }
                            /**************** This block is for partial payments only (ENDS) ****************/

                            //console.log('paymentStatus', paymentStatus)

                            orderModel = {
                                id: txnOrderId?.split('-')[1],
                                cardNo: null,
                                orderNo: parseInt(txnOrderId?.split('-')[0]),
                                orderAmount,
                                paidAmount: !isCancelled
                                    ? (isLoyaltyPointsPayment || isLastPartialPayment) ? orderAmount : paymentStatus?.purchaseAmount
                                    : 0,
                                balanceAmount: isLoyaltyPointsPayment 
                                    ? 0
                                    : (paymentType === PaymentSelectionType.PARTIAL) ? (orderAmount - partialAmount) : 0,
                                isValid: true,
                                status: !isCancelled ? paymentStatus?.statusId : PaymentStatus.DECLINED,
                                authCode: !isCancelled
                                    ? (gateway?.toLowerCase() === PaymentMethodType.PAYPAL?.toLowerCase()) ? data?.extras?.token : paymentGatewayOrderTxnId
                                    : null,
                                issuerUrl: null,
                                paRequest: null,
                                pspSessionCookie: JSON.stringify({ ...rest }),
                                pspResponseCode: null,
                                pspResponseMessage: null,
                                paymentGatewayId: paymentMethod?.id,
                                paymentGateway: paymentMethod?.systemName,
                                token: null,
                                payerId: null,
                                cvcResult: null,
                                avsResult: null,
                                secure3DResult: null,
                                cardHolderName: null,
                                issuerCountry: null,
                                info1: '',
                                fraudScore: null,
                                paymentMethod: gateway,
                                cardType: null,
                                operatorId: null,
                                refStoreId: null,
                                tillNumber: null,
                                externalRefNo: null,
                                expiryYear: null,
                                expiryMonth: null,
                                isMoto: false,
                                upFrontPayment: false,
                                upFrontAmount: '0.00',
                                isPrePaid: !isCOD,
                                isPartialPaymentEnabled,

                                discountedTotal: bankOfferDetails?.discountedTotal ?? 0,
                                externalPromoCode: bankOfferDetails?.voucherCode ?? null,
                                externalVoucher: bankOfferDetails?.voucherCode
                                    ? {
                                        code: bankOfferDetails?.offerCode,
                                        additionalInfo1: bankOfferDetails?.value,
                                        additionalInfo2: bankOfferDetails?.status,
                                    }
                                    : null,
                                ...{ ...getPaymentInfoPayload(paymentStatus?.paymentInfo || data?.extras?.paymentInfo), paymentInfo9, }
                            };
                        }

                        if (orderModel) {
                            const paymentResponseInput = {
                                model: orderModel,
                                orderId: orderId,
                            };
                            console.log('---- paymentResponseInput ----', JSON.stringify(paymentResponseInput))
                            await Logger.logPayment({ data: orderModel, message: `${gateway?.toLowerCase()} | UpdatePaymentResponse API20 Request` }, { headers: {}, cookies: {} })
                            const { result: paymentResponseResult } = await Checkout.updatePaymentResponse(paymentResponseInput, { headers: data?.extras?.headers, cookies: data?.extras?.cookies });
                            if (paymentResponseResult) {

                                await Logger.logPayment({ data: paymentResponseResult, message: `${gateway?.toLowerCase()} | UpdatePaymentResponse API20 Response` }, { headers: {}, cookies: {} })

                                // Get order details
                                const { result: orderResultPostPaymentResponse }: any = await Order.get(orderId, { cookies: data?.extras?.cookies });
                                console.log("---- orderResultPostPaymentResponse ----", orderResultPostPaymentResponse);

                                // Handle post-payment actions (e.g., gift card redemption)
                                if (orderResultPostPaymentResponse?.id) {
                                    await this.handlePostPaymentResponseActions(gateway, orderId, txnOrderId, amountToBePaid, data?.extras, orderResultPostPaymentResponse);
                                }

                                return isCancelled
                                    ? PaymentStatus.DECLINED
                                    : (paymentStatus?.statusId === PaymentStatus.INITIATED) ? PaymentStatus.INITIATED
                                        : ((paymentStatus?.statusId === PaymentStatus.PAID || paymentStatus?.statusId === PaymentStatus.AUTHORIZED) || (orderResultPostPaymentResponse?.id && orderResultPostPaymentResponse?.orderStatusCode === OrderStatus.APPROVED))
                                            ? PaymentStatus.PAID
                                            : PaymentStatus.PENDING;
                                /*return isCancelled
                                    ? PaymentStatus.DECLINED
                                    : ((gateway?.toLowerCase() === PaymentMethodType.PAYPAL?.toLowerCase() && paymentStatus?.statusId === PaymentStatus.PAID) || (orderResultPostPaymentResponse?.id && orderResultPostPaymentResponse?.orderStatusCode === OrderStatus.APPROVED))
                                        ? PaymentStatus.PAID
                                        : PaymentStatus.PENDING;*/
                            }

                        }
                    }
                } else if (gateway?.toLowerCase() == 'loyalty') {
                    const { orderId } = data;
                    let isPartialPayment = (paymentType === PaymentSelectionType.PARTIAL)

                    let orderAmount = 0;
                    let totalPartiallyPaidAmount = 0;

                    // Try to get order details if orderId exists
                    if (orderId) {
                        const { result: orderResult }: any = await Order.get(orderId, { headers: data?.extras?.headers, cookies: data?.extras?.cookies });

                        // Get order amount from order if it exists
                        if (orderResult?.id && orderResult?.id !== Guid.empty) {
                            orderAmount = orderResult?.grandTotal?.raw?.withTax || 0;

                            // Get all payments for this order.
                            const payments = orderResult?.payments || [];

                            // Get all partial payments for this order.
                            const orderPayments = payments?.filter((x: any) => x?.isPartialPaymentEnabled && x?.orderAmount == orderAmount) || [];

                            // Calculate the total partially paid amount for this order (from recorded payments).
                            totalPartiallyPaidAmount = orderPayments?.reduce((sum: any, x: any) => sum + x.paidAmount, 0) || 0;
                        }
                    }

                    // If order doesn't exist or orderAmount is 0, get amount from basket (for first full payment with loyalty)
                    if (orderAmount === 0) {
                        const basketId = data?.extras?.cookies?.basketId;
                        if (basketId) {
                            const { result: basket } = await Basket.get({ basketId }, { headers: data?.extras?.headers, cookies: data?.extras?.cookies });
                            if (basket?.id && basket?.id !== Guid.empty) {
                                orderAmount = basket?.grandTotal?.raw?.withTax || 0;
                            }
                        }
                    }

                    // Preserve the original value (without loyalty) for handleLoyaltyPointsPayment
                    const totalPartiallyPaidAmountWithoutLoyalty = totalPartiallyPaidAmount;
                    loyaltyPointsPaymentResponse = await this.handleLoyaltyPointsPayment(isPartialPayment, orderAmount, data?.extras, totalPartiallyPaidAmountWithoutLoyalty, true)
                    const isLoyaltyPointsPayment = (loyaltyPointsPaymentResponse?.id && loyaltyPointsPaymentResponse?.id !== Guid.empty)
                    // Return an object with status and orderId so the frontend can redirect correctly
                    return {
                        status: isLoyaltyPointsPayment ? PaymentStatus.PAID : PaymentStatus.PENDING,
                        orderId: loyaltyPointsPaymentResponse?.orderId || null,
                    };
                }
            }
        } catch (error: any) {
            await Logger.logPayment(error, { headers: {}, cookies: {} })
            return { hasError: true, error: error }
        }
        return null;
    }

    /**
     * Process the payment hook.
     * @param {IPaymentHookProcessingData} data The payment hook processing data.
     * @returns {Promise<any>} The promise of the processed payment hook result.
     */
    async processPaymentHook(data: IPaymentHookProcessingData): Promise<any> {
        try {
            await Logger.logPayment({ data, message: `Log | WebhookData | processPaymentHook` }, { headers: {}, cookies: {} })
            let paymentNo, orderNo;
            let paymentGatewayOrderTxnId = Defaults.String.Value;
            const { paymentMethodTypeId, paymentMethodType, data: hookData } = data

            // Special handling for OmniCapital
            // ================================
            // The UrlEncoded webhook data from Omnicapital doesn't handle encoded data, which is a bug at their end.
            // Therefore, use API key from config instead of webhook data
            // This fixes the URL decoding issue where '+' becomes ' ' in webhook data
            if (paymentMethodTypeId === PaymentMethodTypeId.OMNICAPITAL) {

                if (DEBUG_LOGGING_ENABLED) {
                    // TODO: Debugging Log
                    await Logger.logPayment({ data: { hookData }, message: `Log | hookData | ${hookData?.Status}` }, { headers: {}, cookies: {} })
                }

                // Ensure BCEnvironment is properly initialized for OmniCapital webhooks
                // The extras are passed inside hookData.extras from the webhook handler
                const extras = hookData?.extras;
                if (extras?.clientId && extras?.sharedSecret) {
                    console.log('--- Initializing BCEnvironment for OmniCapital webhook ---');
                    BCEnvironment.init(extras.clientId, extras.sharedSecret, extras.config, extras.authUrl, extras.baseUrl);

                    // Also add extras to BCEnvironment for OmniCapitalEnvironment to use
                    BCEnvironment.addExtras({
                        country: extras?.country || 'GB',
                        currency: extras?.currency || 'GBP',
                        language: extras?.language || 'en'
                    });
                } else {
                    console.error('--- WARNING: Missing BCEnvironment credentials for OmniCapital webhook ---');
                    console.error('hookData.extras:', hookData?.extras);
                    console.error('data structure:', { paymentMethodTypeId, paymentMethodType, dataKeys: Object.keys(data) });
                }

                // Replace API key if needed
                if (hookData?.api_key) {
                    const config: any = BCEnvironment.getConfig();
                    const configApiKey = config?.settings?.find((x: any) => x.key === "Signature")?.value;
                    if (configApiKey) {
                        console.log('--- Replacing OmniCapital API key from config ---');
                        hookData.api_key = configApiKey;
                    }
                }
            }

            // Read transaction type from the incoming hook data.
            const paymentTransactionStatus = getPaymentTransactionStatus(paymentMethodTypeId, hookData);
            console.log('--- paymentTransactionStatus ---', paymentTransactionStatus)
            if (DEBUG_LOGGING_ENABLED) {
                // TODO: Debugging Log
                await Logger.logPayment({ data: { paymentTransactionStatus }, message: `Log | ${hookData?.Status}` }, { headers: {}, cookies: {} })
            }

            // If web hook transaction is applicable for further processing.
            if (paymentTransactionStatus.toLowerCase() !== PaymentTransactionStatus.NONE.toLowerCase()) {
                let orderId;
                if (paymentMethodTypeId === PaymentMethodTypeId.PAYPAL) {
                    const details: string = await getPaymentTransactionOrderId(paymentMethodTypeId, hookData);
                    console.log('--- details ---', details)
                    if (details) {
                        orderId = details?.split(',')[0];
                        const paymentNoDetails = details?.split(',')[1];
                        if (paymentNoDetails && paymentNoDetails?.split('-')?.length) {
                            orderNo = paymentNoDetails?.split('-')[0];
                            paymentNo = paymentNoDetails?.split('-')[1];
                        }
                    }
                } else if (paymentMethodTypeId === PaymentMethodTypeId.OMNICAPITAL) {
                    orderId = await getPaymentTransactionOrderId(paymentMethodTypeId, hookData);
                    const retailerUniqueRef = hookData?.["Identification[RetailerUniqueRef]"]
                    if (retailerUniqueRef) {
                        const json: any = tryParseJson(retailerUniqueRef)
                        if (json?.orderId && json?.orderId?.split('-')?.length) {
                            orderNo = json?.orderId?.split('-')[0];
                            paymentNo = json?.orderId?.split('-')[1];
                        }
                    }
                } else {
                    orderId = await getPaymentTransactionOrderId(paymentMethodTypeId, hookData);
                }

                console.log('--- orderId ---', orderId)
                if (DEBUG_LOGGING_ENABLED) {
                    // TODO: Debugging Log
                    await Logger.logPayment({ data: { orderId }, message: `Log | ${hookData?.Status} | orderId` }, { headers: {}, cookies: {} })
                }

                if (orderId != Defaults.Guid.Value) {
                    const { result: orderResult }: any = await Order.get(orderId, { headers: data?.extras?.headers || {}, cookies: Defaults.Object.Value });
                    console.log('--- orderResult ---', orderResult)
                    if (orderResult?.id && orderResult?.id != Defaults.Guid.Value) {

                        if (paymentMethodTypeId === PaymentMethodTypeId.CHECKOUT) {
                            paymentGatewayOrderTxnId = hookData?.data?.id;
                        } else if (paymentMethodTypeId === PaymentMethodTypeId.PAYPAL) {
                            paymentGatewayOrderTxnId = hookData?.resource?.supplementary_data?.related_ids?.order_id;
                        } else if (paymentMethodTypeId === PaymentMethodTypeId.OMNICAPITAL) {
                            paymentGatewayOrderTxnId = hookData?.LoanApplicationId;
                        }
                        console.log('--- paymentGatewayOrderTxnId ---', paymentGatewayOrderTxnId)
                        if (DEBUG_LOGGING_ENABLED) {
                            // TODO: Debugging Log
                            await Logger.logPayment({ data: { paymentGatewayOrderTxnId }, message: `Log | ${hookData?.Status} | paymentGatewayOrderTxnId` }, { headers: {}, cookies: {} })
                        }

                        const payments = orderResult?.payments;
                        if (payments?.length) {
                            const dbOrderAmount = orderResult?.grandTotal?.raw?.withTax || 0

                            // Call gateway specific SDK API to get the order/payment status.
                            let paymentStatus = await this.getPaymentStatus(paymentMethodType, paymentGatewayOrderTxnId, true, dbOrderAmount, hookData);
                            if (paymentMethodTypeId === PaymentMethodTypeId.OMNICAPITAL) {
                                paymentStatus = { ...paymentStatus, orderDetails: { ...paymentStatus?.orderDetails, orderNo, paymentNo, } }
                            }
                            console.log('--- paymentStatus ---', paymentStatus)
                            if (DEBUG_LOGGING_ENABLED) {
                                // TODO: Debugging Log
                                await Logger.logPayment({ data: { paymentStatus }, message: `Log | ${hookData?.Status} | ${paymentGatewayOrderTxnId}` }, { headers: {}, cookies: {} })
                            }

                            if (paymentMethodTypeId !== PaymentMethodTypeId.PAYPAL && paymentMethodTypeId !== PaymentMethodTypeId.OMNICAPITAL) {
                                paymentNo = getPaymentNo(paymentMethodTypeId, paymentStatus?.orderDetails);
                            }
                            console.log('--- paymentNo ---', paymentNo)
                            if (DEBUG_LOGGING_ENABLED) {
                                // TODO: Debugging Log
                                await Logger.logPayment({ data: { paymentNo }, message: `Log | ${hookData?.Status} | ${paymentGatewayOrderTxnId}` }, { headers: {}, cookies: {} })
                            }


                            // Get all partial payments for this order.
                            const orderPayments = payments?.filter((x: any) => x?.isPartialPaymentEnabled && x?.orderAmount == dbOrderAmount) || [];

                            // Calculate the total partially paid amount for this order.
                            const totalPartiallyPaidAmount = orderPayments?.reduce((sum: any, x: any) => sum + x.paidAmount, 0) || 0;
                            console.log('totalPartiallyPaidAmount', totalPartiallyPaidAmount)
                            if (DEBUG_LOGGING_ENABLED) {
                                // TODO: Debugging Log
                                await Logger.logPayment({ data: { totalPartiallyPaidAmount }, message: `Log | ${hookData?.Status} | ${paymentGatewayOrderTxnId}` }, { headers: {}, cookies: {} })
                            }

                            let isPartialPaymentEnabled = (paymentStatus?.paymentType === PaymentSelectionType.PARTIAL)

                            // If payment type is FULL and there are any partial payments, then it is a last partial payment.
                            if (paymentStatus?.paymentType === PaymentSelectionType.FULL && totalPartiallyPaidAmount > 0) {

                                // This is a partial payment.
                                isPartialPaymentEnabled = true
                            }

                            if (paymentTransactionStatus.toLowerCase() === PaymentTransactionStatus.ORDER_REFUNDED.toLowerCase()) {
                                // Order Refunded

                            } else {

                                const processTxn = (paymentTransactionStatus.toLowerCase() === PaymentTransactionStatus.TXN_CHARGED.toLowerCase() || paymentTransactionStatus.toLowerCase() === PaymentTransactionStatus.TXN_FAILED.toLowerCase() || paymentTransactionStatus.toLowerCase() === PaymentTransactionStatus.TXN_INITIATED.toLowerCase())
                                let statusId = PaymentStatus.DECLINED
                                const payment = payments?.find((x: any) => x?.id == paymentNo && (x?.status == PaymentStatus.PENDING || x?.status == PaymentStatus.INITIATED || x?.status == PaymentStatus.PROCESSING));
                                console.log('--- payment ---', payment)
                                console.log('--- processTxn ---', `${processTxn}`)
                                if (DEBUG_LOGGING_ENABLED) {
                                    // TODO: Debugging Log
                                    await Logger.logPayment({ data: { processTxn, payment }, message: `Log | ${hookData?.Status} | ${paymentGatewayOrderTxnId}` }, { headers: {}, cookies: {} })
                                }

                                if (payment && processTxn /*&& paymentStatus?.statusId === PaymentStatus.PENDING*/) {
                                    let result = Defaults.Object.Value;
                                    const orderValue = paymentStatus?.purchaseAmount;
                                    const paymentStatusId: number = paymentStatus?.statusId
                                    console.log('--- paymentStatusId ---', paymentStatusId)
                                    if (paymentStatusId === PaymentStatus.INITIATED || paymentStatusId === PaymentStatus.PAID) {
                                        console.log('--- SuccessUpdate ---')
                                        const explicitOrderStatusId = (paymentStatusId === PaymentStatus.INITIATED) ? paymentStatusId : PaymentStatus.PENDING
                                        const explicitPaidAmount = (paymentStatusId === PaymentStatus.INITIATED) ? paymentStatus.purchaseAmount : 0
                                        result = await this.paymentHookOrderSuccessUpdate(paymentMethodType, paymentMethodTypeId, orderId, paymentStatus?.orderDetails, statusId, orderValue, orderResult, { paymentNo, orderNo, hookData, paymentType: paymentStatus?.paymentType, partialAmount: paymentStatus?.partialAmount, isPartialPaymentEnabled, totalPartiallyPaidAmount, headers: data?.extras?.headers, }, explicitOrderStatusId, explicitPaidAmount)
                                    } else if (paymentStatusId == PaymentStatus.DECLINED) {
                                        console.log('--- FailureUpdate ---')
                                        result = await this.paymentHookOrderFailureUpdate(paymentMethodType, paymentMethodTypeId, orderId, paymentStatus?.orderDetails, statusId, orderValue, orderResult, { paymentNo, orderNo, hookData, paymentType: paymentStatus?.paymentType, partialAmount: paymentStatus?.partialAmount, isPartialPaymentEnabled, totalPartiallyPaidAmount, headers: data?.extras?.headers, })
                                    }
                                    return result;
                                }
                            }
                        }
                    }

                }
            }
        } catch (error: any) {
            await Logger.logPayment({ data: error, message: `Log | Error | processPaymentHook` }, { headers: {}, cookies: {} })
            //await Logger.logPayment(error, { headers: {}, cookies: {} })
            return { hasError: true, error: error }
        }
        return null;
    }

    /**
     * Retrieves the payment status for a given payment gateway and transaction data.
     * 
     * This method interacts with specific payment gateway SDKs to obtain the order or payment status.
     * It supports various payment gateways including PayPal, Checkout, Klarna, Stripe, and ClearPay.
     * The method determines the payment status based on the gateway-specific response and calculates
     * the purchase amount from the order details.
     * 
     * @param gateway - The name of the payment gateway used for the transaction.
     * @param data - The transaction data required to fetch the payment status from the gateway.
     * @param returnOrderDetails - Flag indicating whether to return order details in the response.
     * @returns A promise that resolves to an object containing the status ID, purchase amount, and
     * optionally the order details if `returnOrderDetails` is true.
     */
    private async getPaymentStatus(gateway: string, data: any, returnOrderDetails = false, orderValue = 0, hookData: any = {}): Promise<{ statusId: number, purchaseAmount: number, orderDetails?: any, paymentType: string, partialAmount?: number, hookData?: any, paymentInfo?: any }> {
        let orderDetails: any = Defaults.Object.Value;
        let purchaseAmount = 0, paymentType = PaymentSelectionType.FULL, partialAmount = 0;
        let statusId = PaymentStatus.PENDING;
        let paymentInfo: any = null

        switch (gateway?.toLowerCase()) {

            case PaymentMethodType.PAYPAL?.toLowerCase():

                // Get PayPal payment details
                let paypalOrderDetails = orderDetails = await new PayPalPayment().getOrderDetails(data);

                try {
                    await Logger.logPayment({ data: paypalOrderDetails, message: `${gateway?.toLowerCase()} | GetPaymentStatus` }, { headers: {}, cookies: {} })
                } catch (error: any) {
                    // Bypass error incurred due to logging.
                }

                // Call get payment status once again if status received is uncaptured.
                if (!(paypalOrderDetails?.status === PayPalGateway.PaymentStatus.COMPLETED || paypalOrderDetails?.status === PayPalGateway.PaymentStatus.APPROVED || paypalOrderDetails?.status === PayPalGateway.PaymentStatus.VOIDED)) {
                    paypalOrderDetails = orderDetails = await new PayPalPayment().getOrderDetails(data);

                    try {
                        await Logger.logPayment({ data: paypalOrderDetails, message: `${gateway?.toLowerCase()} | GetPaymentStatus` }, { headers: {}, cookies: {} })
                    } catch (error: any) {
                        // Bypass error incurred due to logging.
                    }
                }

                if (paypalOrderDetails?.status === PayPalGateway.PaymentStatus.COMPLETED || paypalOrderDetails?.status === PayPalGateway.PaymentStatus.APPROVED) {
                    statusId = PaymentStatus.PAID;
                } else if (paypalOrderDetails?.status === PayPalGateway.PaymentStatus.VOIDED) {
                    statusId = PaymentStatus.DECLINED;
                }
                purchaseAmount = paypalOrderDetails?.purchase_units?.length
                    ? parseFloat(paypalOrderDetails?.purchase_units[0]?.amount?.value.toString() || Defaults.Int.Value.toString())
                    : Defaults.Int.Value;
                const customId = paypalOrderDetails?.purchase_units?.length
                    ? paypalOrderDetails?.purchase_units[0]?.custom_id
                    : Defaults.String.Value;
                if (customId) {
                    const customIdObj: any = tryParseJson(customId);
                    paymentType = customIdObj?.paymentType || PaymentSelectionType.FULL;
                    partialAmount = customIdObj?.partialAmount || purchaseAmount;
                }
                break;

            case PaymentMethodType.CHECKOUT?.toLowerCase():

                // Get Checkout payment details
                const checkoutOrderDetails = orderDetails = await new CheckoutPayment().getOrderDetails(data);

                try {
                    await Logger.logPayment({ data: checkoutOrderDetails, message: `${gateway?.toLowerCase()} | GetPaymentStatus` }, { headers: {}, cookies: {} })
                } catch (error: any) {
                    // Bypass error incurred due to logging.
                }

                if (checkoutOrderDetails?.approved || (checkoutOrderDetails?.status === CheckoutGateway.PaymentStatus.PAID || checkoutOrderDetails?.status === CheckoutGateway.PaymentStatus.CAPTURED)) {
                    statusId = PaymentStatus.PAID;
                } else {
                    if (checkoutOrderDetails?.status === CheckoutGateway.PaymentStatus.DECLINED || checkoutOrderDetails?.status === CheckoutGateway.PaymentStatus.CANCELED || checkoutOrderDetails?.status === CheckoutGateway.PaymentStatus.EXPIRED) {
                        statusId = PaymentStatus.DECLINED;
                    }
                }
                purchaseAmount = checkoutOrderDetails?.amount / 100.0;
                paymentType = checkoutOrderDetails?.metadata?.paymentType || PaymentSelectionType.FULL;
                partialAmount = checkoutOrderDetails?.metadata?.partialAmount || purchaseAmount;
                break;

            case PaymentMethodType.KLARNA?.toLowerCase():

                // Get Klarna payment details
                const klarnaOrderDetails = orderDetails = await new KlarnaPayment().getOrderDetails(data);
                if (klarnaOrderDetails?.status?.toLowerCase() === KlarnaGateway.PaymentStatus.AUTHORIZED?.toLowerCase() || klarnaOrderDetails?.status?.toLowerCase() === KlarnaGateway.PaymentStatus.CAPTURED?.toLowerCase()) {
                    statusId = PaymentStatus.PAID;
                }
                purchaseAmount = parseFloat(klarnaOrderDetails?.order_amount.toString()) / 100.0;
                const merchantData = klarnaOrderDetails?.merchant_data || Defaults.String.Value;
                if (merchantData) {
                    const merchantDataObj: any = tryParseJson(merchantData);
                    paymentType = merchantDataObj?.paymentType || PaymentSelectionType.FULL;
                    partialAmount = merchantDataObj?.partialAmount || purchaseAmount;
                }
                break;

            case PaymentMethodType.STRIPE?.toLowerCase():

                // Get Stripe payment details
                const stripeOrderDetails = orderDetails = await new StripePayment().getOrderDetails(data);
                if (stripeOrderDetails?.status?.toLowerCase() === StripeGateway.PaymentStatus.SUCCEEDED?.toLowerCase()) {
                    statusId = PaymentStatus.PAID;
                }
                purchaseAmount = parseFloat(stripeOrderDetails?.amount_received.toString()) / 100.0;
                paymentType = stripeOrderDetails?.metadata?.paymentType || PaymentSelectionType.FULL;
                partialAmount = parseFloat(stripeOrderDetails?.metadata?.partialAmount?.toString() || "0") || purchaseAmount;
                break;

            case PaymentMethodType.CLEAR_PAY?.toLowerCase():

                // Get ClearPay payment details
                const clearPayOrderDetails = orderDetails = await new ClearPayPayment().getOrderDetails(data);

                try {
                    await Logger.logPayment({ data: clearPayOrderDetails, message: `${gateway?.toLowerCase()} | GetPaymentStatus` }, { headers: {}, cookies: {} })
                } catch (error: any) {
                    // Bypass error incurred due to logging.
                }

                if (clearPayOrderDetails?.status?.toLowerCase() === ClearPayGateway.PaymentStatus.APPROVED?.toLowerCase()) {
                    statusId = PaymentStatus.PAID;
                } else {
                    statusId = PaymentStatus.DECLINED;
                }
                purchaseAmount = parseFloat(clearPayOrderDetails?.originalAmount?.amount?.toString());
                const merchantReference = clearPayOrderDetails?.merchantReference;
                if (merchantReference) {
                    const merchantReferenceObj: any = tryParseJson(merchantReference);
                    paymentType = merchantReferenceObj?.paymentType || PaymentSelectionType.FULL;
                    partialAmount = merchantReferenceObj?.partialAmount || purchaseAmount;
                }
                break;

            case PaymentMethodType.OMNICAPITAL?.toLowerCase():
                const omniCapitalOrderDetails = orderDetails = await new OmniCapitalPayment().getOrderDetails(data);
                switch (omniCapitalOrderDetails?.Status?.toLowerCase()) {
                    case OmniCapitalGateway.PaymentStatus.CDS_NOTE_REQUIRED?.toLowerCase():
                        statusId = PaymentStatus.INITIATED;
                        break;

                    case OmniCapitalGateway.PaymentStatus.ORDER_FULFILLED?.toLowerCase():

                        // Special handling to cater OmniCapital system's bug. 
                        // When the webhook is triggered for "COMPLETE" status
                        // then the order status at their end is still "ORDER FULFILLED".
                        if (hookData?.Status && hookData?.Status?.toLowerCase() === OmniCapitalGateway.PaymentStatus.COMPLETE?.toLowerCase()) {

                            // If this is "COMPLETE" webhook hit and current status is "ORDER FULFILLED".
                            statusId = PaymentStatus.PAID;
                        }
                        break;


                    case OmniCapitalGateway.PaymentStatus.COMPLETE?.toLowerCase():
                        statusId = PaymentStatus.PAID;
                        break;

                    case OmniCapitalGateway.PaymentStatus.PENDING?.toLowerCase():
                    case OmniCapitalGateway.PaymentStatus.IN_PROGRESS?.toLowerCase():
                    case OmniCapitalGateway.PaymentStatus.AWAITING_FULFILMENT?.toLowerCase():
                    case OmniCapitalGateway.PaymentStatus.EXCEPTION?.toLowerCase():
                    case OmniCapitalGateway.PaymentStatus.REFERRAL_OVERRIDE_APPROVE?.toLowerCase():
                    case OmniCapitalGateway.PaymentStatus.REFERRAL_OVERRIDE_RESCORE?.toLowerCase():
                    case OmniCapitalGateway.PaymentStatus.SIGN_DOCUMENTS.toLowerCase():
                    case OmniCapitalGateway.PaymentStatus.SIGN_DOCUMENTS_AMENDMENT.toLowerCase():
                        statusId = PaymentStatus.INITIATED;
                        break;

                    case OmniCapitalGateway.PaymentStatus.CDS_NOTE_REQUIRED.toLowerCase():
                        statusId = PaymentStatus.INITIATED;
                        break;

                    case OmniCapitalGateway.PaymentStatus.CDS_NOTE_REVIEW.toLowerCase():
                    case OmniCapitalGateway.PaymentStatus.CDS_NOTE_REVIEW_CUSTOMER.toLowerCase():
                    case OmniCapitalGateway.PaymentStatus.CDS_NOTE_REVIEW_CUSTOMER_INVESTIGATION.toLowerCase():
                    case OmniCapitalGateway.PaymentStatus.CDS_NOTE_REVIEW_CUSTOMER_ISSUE.toLowerCase():

                        // Special handling to cater OmniCapital system's bug. 
                        // When the webhook is triggered for "CDS_NOTE_REQUIRED" status
                        // then the order status at their end is still "CDS_NOTE_REVIEW".
                        if (hookData?.Status && hookData?.Status?.toLowerCase() === OmniCapitalGateway.PaymentStatus.CDS_NOTE_REQUIRED?.toLowerCase()) {

                            // If this is "CDS_NOTE_REQUIRED" webhook hit and current status is "CDS_NOTE_REVIEW".
                            statusId = PaymentStatus.INITIATED;
                        } else {
                            statusId = PaymentStatus.PENDING;
                        }
                        break;

                    case OmniCapitalGateway.PaymentStatus.PAYMENT_REQUESTED.toLowerCase():
                        statusId = PaymentStatus.PENDING;
                        break;

                    case OmniCapitalGateway.PaymentStatus.DECLINED.toLowerCase():
                    case OmniCapitalGateway.PaymentStatus.FINANCE_OFFER_WITHDRAWN.toLowerCase():
                    case OmniCapitalGateway.PaymentStatus.ORDER_CANCELLED.toLowerCase():
                    case OmniCapitalGateway.PaymentStatus.APPLICATION_LAPSED.toLowerCase():
                    case OmniCapitalGateway.PaymentStatus.CREDIT_CHECK_DECLINED.toLowerCase():
                    case OmniCapitalGateway.PaymentStatus.CREDIT_CHECK_PRE_DECLINE.toLowerCase():
                        statusId = PaymentStatus.DECLINED;
                        break;
                }
                purchaseAmount = omniCapitalOrderDetails?.Deposit ? parseFloat(omniCapitalOrderDetails?.Deposit?.toString()) : 0;
                paymentType = PaymentSelectionType.FULL;
                partialAmount = orderValue;
                break;

            case PaymentMethodType.NUVEI?.toLowerCase():
            case PaymentMethodType.NUVEI_GOOGLE_PAY?.toLowerCase():
            case PaymentMethodType.NUVEI_APPLE_PAY?.toLowerCase():
            case PaymentMethodType.NUVEI_PAY_BY_BANK?.toLowerCase():

                // Get Nuvei payment details with retry logic
                let nuveiOrderDetails;
                let attempts = 0;
                const MAX_ATTEMPTS = 5;
                const WAIT_TIME_MS = 1000

                do {
                    attempts++;

                    try {
                        await Logger.logPayment({ data: { clientUniqueId: data }, message: `${gateway?.toLowerCase()} | Invoke GetPaymentStatus | Attempt ${attempts}` }, { headers: {}, cookies: {} })
                    } catch (error: any) {
                        // Bypass error incurred due to logging.
                    }

                    nuveiOrderDetails = orderDetails = await new NuveiPayment().getTransactionDetails({ transactionId: data });
                    if (nuveiOrderDetails?.errCode === 0) {
                        break;
                    }
                    // Add {WAIT_TIME_MS} delay before next retry attempt (if not the last attempt)
                    if (attempts < MAX_ATTEMPTS) {
                        await new Promise(resolve => setTimeout(resolve, WAIT_TIME_MS));
                    }
                } while (attempts < MAX_ATTEMPTS);

                try {
                    await Logger.logPayment({ data: nuveiOrderDetails, message: `${gateway?.toLowerCase()} | GetPaymentStatus` }, { headers: {}, cookies: {} })
                } catch (error: any) {
                    // Bypass error incurred due to logging.
                }

                if (nuveiOrderDetails?.transactionDetails?.transactionStatus?.toLowerCase() === NuveiGateway.PaymentStatus.APPROVED?.toLowerCase()) {
                    statusId = PaymentStatus.PAID;
                } else {
                    statusId = PaymentStatus.DECLINED;
                }
                purchaseAmount = nuveiOrderDetails?.partialApproval?.requestedAmount
                    ? parseFloat(nuveiOrderDetails?.partialApproval?.requestedAmount || Defaults.Int.Value.toString())
                    : Defaults.Int.Value;
                paymentType = PaymentSelectionType.FULL;
                partialAmount = purchaseAmount;

                if (nuveiOrderDetails?.paymentOption?.card) {
                    paymentInfo = {
                        paymentInfo1: gateway,
                        paymentInfo2: nuveiOrderDetails?.paymentOption?.card?.bin,
                        paymentInfo4: nuveiOrderDetails?.paymentOption?.card?.cardType,
                        paymentInfo6: nuveiOrderDetails?.paymentOption?.card?.cardBrand,
                    }
                }
                break;
        }
        console.log("payment status", { statusId, purchaseAmount, paymentType, partialAmount });
        return { statusId, purchaseAmount, orderDetails: returnOrderDetails ? orderDetails : Defaults.Object.Value, paymentType, partialAmount, paymentInfo };
    }

    /**
     * Retrieves a payment method based on the provided gateway and headers/cookies.
     * 
     * @param gateway - The name of the payment gateway to retrieve the payment method for.
     * @param { headers, cookies } - The headers and cookies to use while retrieving the payment method.
     * @returns A promise that resolves to the retrieved payment method or null if the payment method could not be found.
     */
    private async getPaymentMethod(gateway: string, { headers, cookies }: any): Promise<any> {

        const data = {
            countryCode: cookies?.Country,
            currencyCode: cookies?.Currency,
            basketId: cookies?.basketId,
        }
        const { result: paymentMethods }: any = await PaymentMethod.getAll(data, { headers, cookies });
        //console.log("paymentMethods", paymentMethods);
        if (paymentMethods?.length) {
            const paymentMethod = paymentMethods?.find((x: any) => x?.systemName?.toLowerCase() === gateway?.toLowerCase());
            return paymentMethod;
        }
        return null;
    }

    /**
     * Updates the payment response in the database after a successful payment hook.
     * @param methodName - The name of the payment method.
     * @param methodId - The id of the payment method.
     * @param orderId - The id of the order.
     * @param order - The order object.
     * @param statusId - The id of the payment status.
     * @param orderValue - The value of the order.
     * @param bcOrder - The order object from the BC database.
     * @param extras - Additional data that may be required for updating the payment response.
     * @returns A promise that resolves to the updated payment response or null if the payment response could not be updated.
     */
    private async paymentHookOrderSuccessUpdate(methodName: string, methodId: number, orderId: string, order: any, statusId: number, orderValue: any, bcOrder: any, extras?: any, explicitOrderStatusId = PaymentStatus.PENDING, explicitPaidAmount = 0) {

        if (bcOrder?.id && matchStrings(orderId, bcOrder?.id, true)) {
            const dbOrderAmount = bcOrder?.grandTotal?.raw?.withTax || 0
            const { paymentType, partialAmount, isPartialPaymentEnabled, totalPartiallyPaidAmount, } = extras;
            let paymentInfo9 = 0
            let isLastPartialPayment = false
            let orderStatusId = PaymentStatus.PENDING


            if (dbOrderAmount > 0) {

                // Get payment method
                console.log('--- paymentMethodType ---', methodName)
                const paymentMethod = await this.getPaymentMethod(methodName, { headers: {}, cookies: {} });
                const paymentMethodId = paymentMethod?.id
                console.log('--- paymentMethodId ---', { paymentMethodId })

                let savePspInfo = getIsSavePSPInfo(methodId, order);

                if (isPartialPaymentEnabled) {
                    paymentInfo9 = orderValue;

                    // If payment type is FULL and there are any partial payments, then it is next partial payment.
                    if (paymentType === PaymentSelectionType.FULL && totalPartiallyPaidAmount > 0) {

                        // Calculate the partial amount.
                        paymentInfo9 = parseFloat((dbOrderAmount - totalPartiallyPaidAmount).toFixed(2))
                    }
                    isLastPartialPayment = ((totalPartiallyPaidAmount + partialAmount) === dbOrderAmount)

                    if (isLastPartialPayment) {
                        orderStatusId = PaymentStatus.PAID
                    }
                } else {
                    orderStatusId = PaymentStatus.PAID
                }

                orderStatusId = (explicitOrderStatusId !== PaymentStatus.PENDING) ? explicitOrderStatusId : orderStatusId

                const orderModel = {
                    id: (methodId === PaymentMethodTypeId.PAYPAL) ? extras?.paymentNo : getPaymentNo(methodId, order),
                    cardNo: null,
                    orderNo: (methodId === PaymentMethodTypeId.PAYPAL) ? extras?.orderNo : getOrderNo(methodId, order),
                    orderAmount: dbOrderAmount,
                    paidAmount: (explicitPaidAmount > 0)
                        ? explicitPaidAmount
                        : isLastPartialPayment ? dbOrderAmount : partialAmount,
                    balanceAmount: (paymentType === PaymentSelectionType.PARTIAL) ? (dbOrderAmount - partialAmount) : 0,
                    isValid: true,
                    status: orderStatusId,
                    authCode: getAuthCode(methodId, order),
                    issuerUrl: null,
                    paRequest: null,
                    pspSessionCookie: getSignature(methodId, order, extras?.hookData),
                    pspResponseCode: statusId,
                    pspResponseMessage: getPSPResponseMsg(methodId, order),
                    paymentGatewayId: paymentMethodId,
                    paymentGateway: methodName,
                    token: null,
                    payerId: null,
                    cvcResult: null,
                    avsResult: null,
                    secure3DResult: null,
                    cardHolderName: null,
                    issuerCountry: null,
                    info1: '',
                    fraudScore: null,
                    paymentMethod: methodName,
                    paymentInfo1: getPSPInfo(methodId, order), // (pspInformation)
                    paymentInfo2: savePspInfo ? getPaymentIdentifier(methodId, order) : null, // (paymentIdentifier)
                    paymentInfo3: getPSPGatewayInfo(methodId, order), // (pspGatewayInfo)
                    paymentInfo4: getCardType(methodId, order), // (cardType)
                    paymentInfo5: getCardIssuer(methodId, order), // (cardIssuer)
                    paymentInfo6: getCardBrand(methodId, order), // (cardBrand)
                    paymentInfo9,
                    cardType: null,
                    operatorId: null,
                    refStoreId: null,
                    tillNumber: null,
                    externalRefNo: null,
                    expiryYear: null,
                    expiryMonth: null,
                    isMoto: false,
                    upFrontPayment: false,
                    upFrontAmount: '0.00',
                    isPrePaid: false,
                    isPartialPaymentEnabled,
                }

                const paymentResponseInput = {
                    model: orderModel,
                    orderId: orderId,
                };

                await Logger.logPayment({ data: orderModel, message: `${methodName?.toLowerCase()} | UpdatePaymentWebhook | UpdatePaymentResponse API20 Request` }, { headers: {}, cookies: {} })
                console.log('--- OrderSuccess paymentResponseInput ---', JSON.stringify(paymentResponseInput))
                const { result: paymentResponseResult } = await Checkout.updatePaymentResponse(paymentResponseInput, { cookies: {} });
                return paymentResponseResult;
            }
        }
        return null;
    }

    /**
     * Handles the update of payment response in the case of a failed payment hook.
     * 
     * This method constructs the order model with payment information for a failed
     * payment and updates the payment response in the database. It checks if the
     * order ID matches with the BC order ID and processes the update if the order
     * amount is valid.
     * 
     * @param methodName - The name of the payment method.
     * @param methodId - The ID of the payment method.
     * @param orderId - The ID of the order.
     * @param order - The order object containing payment details.
     * @param statusId - The ID indicating the status of the payment.
     * @param orderValue - The value of the order.
     * @param bcOrder - The order object from the BC database.
     * @param extras - Additional data that may be required for updating the payment response.
     * @returns A promise that resolves to the updated payment response or null if the update could not be processed.
     */
    private async paymentHookOrderFailureUpdate(methodName: string, methodId: number, orderId: string, order: any, statusId: number, orderValue: any, bcOrder: any, extras?: any) {

        if (bcOrder?.id && matchStrings(orderId, bcOrder?.id, true)) {
            const orderAmount = bcOrder?.grandTotal?.raw?.withTax || 0

            if (orderAmount > 0) {

                // Get payment method
                console.log('--- paymentMethodType ---', methodName)
                const paymentMethod = await this.getPaymentMethod(methodName, { headers: {}, cookies: {} });
                const paymentMethodId = paymentMethod?.id
                console.log('--- paymentMethodId ---', { paymentMethodId })

                let savePspInfo = getIsSavePSPInfo(methodId, order);

                const orderModel = {
                    id: (methodId === PaymentMethodTypeId.PAYPAL) ? extras?.paymentNo : getPaymentNo(methodId, order),
                    cardNo: null,
                    orderNo: (methodId === PaymentMethodTypeId.PAYPAL) ? extras?.orderNo : getOrderNo(methodId, order),
                    orderAmount,
                    paidAmount: 0,
                    balanceAmount: 0,
                    isValid: true,
                    status: statusId,
                    authCode: getAuthCode(methodId, order),
                    issuerUrl: null,
                    paRequest: null,
                    pspSessionCookie: getSignature(methodId, order, extras?.hookData),
                    pspResponseCode: statusId,
                    pspResponseMessage: getPSPResponseMsg(methodId, order),
                    paymentGatewayId: paymentMethodId,
                    paymentGateway: methodName,
                    token: null,
                    payerId: null,
                    cvcResult: null,
                    avsResult: null,
                    secure3DResult: null,
                    cardHolderName: null,
                    issuerCountry: null,
                    info1: '',
                    fraudScore: null,
                    paymentMethod: methodName,
                    paymentInfo1: getPSPInfo(methodId, order), // (pspInformation)
                    paymentInfo2: savePspInfo ? getPaymentIdentifier(methodId, order) : null, // (paymentIdentifier)
                    paymentInfo3: getPSPGatewayInfo(methodId, order), // (pspGatewayInfo)
                    paymentInfo4: getCardType(methodId, order), // (cardType)
                    paymentInfo5: getCardIssuer(methodId, order), // (cardIssuer)
                    paymentInfo6: getCardBrand(methodId, order), // (cardBrand)
                    paymentInfo9: 0,
                    cardType: null,
                    operatorId: null,
                    refStoreId: null,
                    tillNumber: null,
                    externalRefNo: null,
                    expiryYear: null,
                    expiryMonth: null,
                    isMoto: false,
                    upFrontPayment: false,
                    upFrontAmount: '0.00',
                    isPrePaid: false,
                    isPartialPaymentEnabled: false,
                }

                const paymentResponseInput = {
                    model: orderModel,
                    orderId: orderId,
                };
                await Logger.logPayment({ data: orderModel, message: `${methodName?.toLowerCase()} | UpdatePaymentWebhook | UpdatePaymentResponse API20 Request` }, { headers: {}, cookies: {} })
                console.log('--- OrderFailure paymentResponseInput ---', JSON.stringify(paymentResponseInput))
                const { result: paymentResponseResult } = await Checkout.updatePaymentResponse(paymentResponseInput, { headers: extras?.headers || {}, cookies: {} });
                return paymentResponseResult;
            }
        }
        return null;
    }

    /**
     * Handles pre-payment actions before processing a payment.
     * Currently, it only checks if there is a valid basket with loyalty value greater than 0.
     * If so, it will perform the necessary actions to update the basket and reduce the loyalty value.
     * @param {any} extras The extras object containing the basketId and other necessary data.
     * @returns {Promise<void>} The promise of the handled pre-payment actions.
     */
    private async handleLoyaltyPointsPayment(isPartialPayment: boolean, orderAmount: number, extras: any, totalPartiallyPaidAmount = 0, loyaltyAsLastPayment = false): Promise<void> {
        const basketId = extras?.cookies?.basketId
        let orderId = ''
        try {
            if (basketId) {
                const { result: basket } = await Basket.get({ basketId }, { headers: extras?.headers, cookies: extras?.cookies })

                // If loyalty points have been redeemed in the basket
                if (basket?.id !== Guid.empty && basket?.loyaltyValue > 0) {
                    const { result: pluginConfig } = await Config.getPluginConfig({ pluginCode: "loyalty" }, { headers: extras?.headers, cookies: extras?.cookies })
                    let paymentMethod: any = {}
                    if (pluginConfig?.settings) {
                        try {
                            const settings = JSON.parse(pluginConfig?.settings)
                            if (settings?.AccountCode && settings?.AccountCode?.split(",").length > 1) {
                                const accountCode = settings?.AccountCode?.split(",")
                                paymentMethod = {
                                    methodId: accountCode?.[0],
                                    methodName: accountCode?.[1],
                                }
                            }
                        } catch (e) {
                        }
                    }
                    const shippingMethodId = basket?.shippingMethodId
                    const selectedShipping = basket?.shippingMethods?.find((x: any) => x?.id === shippingMethodId)
                    const convertOrderInput = {
                        basketId: basket?.id,
                        customerId: basket?.customerId || basket?.userId,
                        basket: null,
                        billingAddress: basket?.billingAddress,
                        shippingAddress: basket?.shippingAddress,
                        selectedShipping,
                        selectedPayment: {
                            id: paymentMethod?.methodId || 0,
                            systemName: paymentMethod?.methodName || '',
                        },
                        storeId: basket?.storeId,
                        Payment: {
                            orderAmount,
                            id: null,
                            cardNo: null,
                            orderNo: 0,
                            paidAmount: 0,
                            balanceAmount: 0,
                            isValid: false,
                            status: 0,
                            authCode: null,
                            issuerUrl: null,
                            paRequest: null,
                            pspSessionCookie: null,
                            pspResponseCode: null,
                            pspResponseMessage: null,
                            paymentGatewayId: paymentMethod?.methodId || 0,
                            paymentGateway: paymentMethod?.methodName || '',
                            token: null,
                            payerId: null,
                            cvcResult: null,
                            avsResult: null,
                            secure3DResult: null,
                            cardHolderName: null,
                            issuerCountry: null,
                            info1: null,
                            fraudScore: null,
                            paymentMethod: paymentMethod?.methodName || '',
                            isVerify: false,
                            isValidAddress: false,
                            lastUpdatedBy: null,
                            operatorId: null,
                            refStoreId: null,
                            tillNumber: null,
                            externalRefNo: null,
                            expiryYear: null,
                            expiryMonth: null,
                            isMoto: false,
                            additionalServiceCharge: '0.0'
                        }
                    }
                    const { errors, message, result: orderResult }: any = await Checkout.convertOrder(convertOrderInput, { headers: extras?.headers, cookies: extras?.cookies })
                    if (!errors || (errors && errors?.length === 0)) {
                        orderId = orderResult?.id

                        const orderModel = {
                            id: orderResult?.payment?.id,
                            cardNo: null,
                            orderNo: orderResult?.payment?.orderNo,
                            orderAmount,
                            paidAmount: loyaltyAsLastPayment ? orderAmount : basket?.loyaltyValue,
                            balanceAmount: loyaltyAsLastPayment
                                ? 0
                                : (isPartialPayment
                                    ? orderAmount - (totalPartiallyPaidAmount + basket?.loyaltyValue)
                                    : Number(Number((orderAmount - basket?.loyaltyValue).toFixed(2)))),
                            isValid: true,
                            status: PaymentStatus.PAID,
                            authCode: '',
                            issuerUrl: null,
                            paRequest: null,
                            pspSessionCookie: JSON.stringify({ loyaltyPoints: basket?.loyaltyPoints, loyaltyValue: basket?.loyaltyValue }),
                            pspResponseCode: PaymentStatus.PAID,
                            pspResponseMessage: '',
                            paymentGatewayId: paymentMethod?.methodId,
                            paymentGateway: paymentMethod?.methodName,
                            token: null,
                            payerId: null,
                            cvcResult: null,
                            avsResult: null,
                            secure3DResult: null,
                            cardHolderName: null,
                            issuerCountry: null,
                            info1: '',
                            fraudScore: null,
                            paymentMethod: paymentMethod?.methodName,
                            paymentInfo1: null, // (pspInformation)
                            paymentInfo2: null, // (paymentIdentifier)
                            paymentInfo3: null, // (pspGatewayInfo)
                            paymentInfo4: null, // (cardType)
                            paymentInfo5: null, // (cardIssuer)
                            paymentInfo6: null, // (cardBrand)
                            paymentInfo9: basket?.loyaltyValue,
                            cardType: null,
                            operatorId: null,
                            refStoreId: null,
                            tillNumber: null,
                            externalRefNo: null,
                            expiryYear: null,
                            expiryMonth: null,
                            isMoto: false,
                            upFrontPayment: false,
                            upFrontAmount: '0.00',
                            isPrePaid: false,
                            isPartialPaymentEnabled: true,
                        }

                        const paymentResponseInput = {
                            model: orderModel,
                            orderId,
                        };

                        await Logger.logPayment({ data: orderModel, message: `${paymentMethod?.methodName?.toLowerCase()} | UpdatePaymentResponse API20 Request` }, { headers: {}, cookies: {} })
                        console.log('--- Loyalty paymentResponseInput ---', JSON.stringify(paymentResponseInput))
                        const { result: paymentResponseResult } = await Checkout.updatePaymentResponse(paymentResponseInput, { cookies: {} });
                        // Return both paymentResponseResult and orderId so the frontend can redirect correctly
                        return { ...paymentResponseResult, orderId }
                    }
                }
            }
        } catch (ex) {
        }
        return null
    }

    private async handlePostPaymentResponseActions(gateway: string, dbOrderId: string, orderId: string, amount: number, extras: any, order: any): Promise<void> {

        // Gift card creation
        if (order?.id !== Guid.empty && order?.items?.length) {
            const paidPayment = order?.payments?.filter((payment: any) => payment?.status === PaymentStatus.PAID || payment?.status === PaymentStatus.AUTHORIZED)

            if (paidPayment?.length) {
                const giftCardItems = order?.items?.filter((item: any) => item?.itemType === 4)

                if (giftCardItems?.length) {
                    try {
                        const currency = order?.currencyCode
                        const purchaseOrderReference = orderId?.split('-')?.length > 0 ? orderId?.split('-')?.[0] : orderId
                        const customerId = order?.customerId
                        const recipientEmail = order?.customer?.email || order?.customer?.username
                        const lines = giftCardItems?.map((item: any) => ({ amount: item?.price?.raw?.withTax ?? 0, currency, recipientEmail, purchaseOrderReference, qty: item?.qty ?? 0 }))
                        
                        const data = { lines, orderId: dbOrderId, customerId }
                        await GiftCard.createGiftCard(data, { headers: extras?.headers, cookies: extras?.cookies });
                    } catch (error) {
                        // Log error but don't fail the payment flow
                    }
                }
            }
        }

        // Gift card redemption
        if (gateway?.toLowerCase() === PaymentMethodType.GIFT_CARD?.toLowerCase()) {
            try {
                const data = { code: extras?.paymentInfo?.paymentInfo2, amount: extras?.partialAmount || amount, orderReference: orderId?.split('-')?.length > 0 ? orderId?.split('-')?.[0] : orderId, transactionReference: orderId }
                await GiftCard.redeem(data, { headers: extras?.headers, cookies: extras?.cookies });
            } catch (error) {
                // Decision: Do we fail the payment or just log?
                // This is a business logic decision
            }
        }

        // Future: Add other post-payment actions here
        // - Loyalty points
        // - Inventory updates
        // - Webhooks
    }
}