import {
  isDefined,
  NETWORK_CONFIG,
  NetworkName,
} from '@railgun-community/shared-models';
import type {
  QuoteParamsSushi,
  RecipeERC20Amount,
  RecipeERC20Info,
  sushiPriceData,
  SwapQuoteData,
  SwapQuoteParamsV2,
} from '../../models';
import { getSushiData, SushiApiEndpoint } from './sushi-fetch';
import { minBalanceAfterSlippage } from '../../utils/number';
import { formatUnits, parseUnits, type ContractTransaction } from 'ethers';
import { InvalidExchangeContractError, SwapQuoteError, QuoteParamsError, NoWayError, InvalidExchangeContractChainError } from './errors';
import { SUSHI_API_NATIVE_ADDRESS } from '../../models/constants';

const SUPPORTED_NETWORKS = [NetworkName.Arbitrum, NetworkName.BNBChain, NetworkName.Ethereum, NetworkName.Polygon] as const

type SupportedNetwork = typeof SUPPORTED_NETWORKS[number]

const isSupportedNetwork = (network: NetworkName): network is SupportedNetwork => SUPPORTED_NETWORKS.includes(network as SupportedNetwork)

const RED_SNWAPPER_ADDRESS: Record<SupportedNetwork, `0x${string}`> = {
    [NetworkName.Arbitrum]: '0xac4c6e212a361c968f1725b4d055b47e63f80b75',
    [NetworkName.BNBChain]: '0xac4c6e212a361c968f1725b4d055b47e63f80b75',
    [NetworkName.Ethereum]: '0xac4c6e212a361c968f1725b4d055b47e63f80b75',
    [NetworkName.Polygon]: '0xac4c6e212a361c968f1725b4d055b47e63f80b75'
}

export class SushiQuote {
  private static getSushiTokenAddress = (erc20: RecipeERC20Info) => {
    if (erc20.isBaseToken ?? false) {
      return SUSHI_API_NATIVE_ADDRESS;
    }
    return erc20.tokenAddress;
  };

  static sushiRouterAddress = (networkName: NetworkName) => {
    if (isSupportedNetwork(networkName)) return RED_SNWAPPER_ADDRESS[networkName]
    throw new InvalidExchangeContractChainError(networkName)
  };

  static supportsNetwork = (networkName: NetworkName) => {
    return isSupportedNetwork(networkName)
  };

  static getQuoteParams = (
    networkName: NetworkName,
    sellERC20Amount: RecipeERC20Amount,
    buyERC20Info: RecipeERC20Info,
    slippageBasisPoints: number,
    activeWalletAddress: Optional<string>,
  ): QuoteParamsSushi => {
    if (sellERC20Amount.amount === 0n) {
      throw new QuoteParamsError('Swap sell amount is 0.');
    }

    const { relayAdaptContract, chain } = NETWORK_CONFIG[networkName];
    const sellTokenAddress = this.getSushiTokenAddress(sellERC20Amount);
    const buyTokenAddress = this.getSushiTokenAddress(buyERC20Info);

    if (sellTokenAddress === buyTokenAddress) {
      throw new QuoteParamsError('Swap sell and buy tokens are the same');
    }

    const params: QuoteParamsSushi = {
      tokenIn: sellTokenAddress,
      tokenOut: buyTokenAddress,
      amount: sellERC20Amount.amount.toString(),
      recipient: activeWalletAddress ?? relayAdaptContract,
      sender: activeWalletAddress ?? relayAdaptContract,
      maxSlippage: slippageBasisPoints / 10_000,
    //   excludedSources: "0xRFQ,Uniswap_V3"
    };
    return params;
  };
  

  private static isValidQuote = (
    networkName: NetworkName,
    response: sushiPriceData,
    sellTokenAddress: string,
    buyTokenAddress: string,
  ): void => {
  
    if(response.status !== 'Success'){
      throw new Error('No route available for this trade');
    }
    const { to } = response.tx;
    if( !isDefined(to) ){
      throw new InvalidExchangeContractError(to, this.sushiRouterAddress(networkName));
    }
      const exchangeAddress =
        // this is not correct, this is the spender that needs to have allowance set to.
        // need to write a new function out or get the updated addresses from 0x sdk?
        this.sushiRouterAddress(networkName);

      const validAddresses = [
          exchangeAddress,
          sellTokenAddress,
          buyTokenAddress
        ].map(addr => addr.toLowerCase());

        if (!validAddresses.includes(to.toLowerCase())) {
          throw new InvalidExchangeContractError(to, exchangeAddress);
        }

  };

  static getSwapQuote = async ({
    networkName,
    sellERC20Amount,
    buyERC20Info,
    slippageBasisPoints,
    isRailgun,
    activeWalletAddress,
  }: SwapQuoteParamsV2): Promise<SwapQuoteData> => {
    const params = SushiQuote.getQuoteParams(
      networkName,
      sellERC20Amount,
      buyERC20Info,
      slippageBasisPoints,
      isRailgun ? undefined : activeWalletAddress
    );

    try {
      const response = await getSushiData<sushiPriceData>(
        SushiApiEndpoint.GetSwapRoute,
        NETWORK_CONFIG[networkName].chain.id,
        isRailgun,
        params,
      );

      console.log('RESP', response)

      const { status } = response;

      if (status !== 'Success') {
        throw new NoWayError();
      }

      this.isValidQuote(
        networkName,
        response,
        params.tokenIn,
        params.tokenOut,
      );
      
      const { assumedAmountOut } = response;

      // auto set slippage of 50 bps if none is found.
      const minimumBuyAmount = minBalanceAfterSlippage(
        BigInt(response.assumedAmountOut),
        BigInt((params?.maxSlippage ?? 0.005) * 10_000),
      );

      const crossContractCall: ContractTransaction = {
        to: response.tx.to,
        data: response.tx.data,
        value: BigInt(response.tx.value ?? 0),
      };

    //   const spender =
    //     // allowance is null sometimes coming back from api, need to check this.
    //     // if it comes back; use its value. if not use the hardcoded value.
    //     issues.allowance !== null
    //       ? issues.allowance.spender
    //       : // according to the api, this is standard across the chains we support.
    //         this.sushiRouterAddress(networkName);

      // calculate a price based on the current buy amount and sell amount.

      const priceBuyAmount = parseFloat(
        formatUnits(assumedAmountOut, buyERC20Info.decimals),
      );
      const minPriceBuyAmount = parseFloat(
        formatUnits(minimumBuyAmount, buyERC20Info.decimals),
      );
      const priceSellAmount = parseFloat(
        formatUnits(sellERC20Amount.amount, sellERC20Amount.decimals),
      );

      const minDecimalFixedInt = parseInt(sellERC20Amount.decimals.toString());
      const price = parseUnits(
        (priceBuyAmount / priceSellAmount).toFixed(minDecimalFixedInt),
        sellERC20Amount.decimals,
      );
      const guaranteedPrice = parseUnits(
        (minPriceBuyAmount / priceSellAmount).toFixed(minDecimalFixedInt),
        sellERC20Amount.decimals,
      );

      return {
        price, // manually calculated
        guaranteedPrice, // manually calculated
        buyERC20Amount: {
          ...buyERC20Info,
          amount: BigInt(assumedAmountOut),
        },
        minimumBuyAmount,
        spender: params.sender,
        crossContractCall,
        slippageBasisPoints: BigInt(slippageBasisPoints),
        sellTokenAddress: response.tokens[response.tokenFrom].address,
        sellTokenValue: response.amountIn,
      };
    } catch (error) {
      throw SwapQuoteError.from(error);
    }
  };
}
