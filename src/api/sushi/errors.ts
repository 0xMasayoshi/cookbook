import { AxiosError } from 'axios';
import type { SushiAPIErrorData } from '../../models';

export abstract class SushiAPIError extends Error {
  override readonly name: string;
  readonly cause: string;

  constructor({ name, cause }: { name: string; cause: string }) {
    super(cause);
    this.name = name;
    this.cause = cause;
    Object.setPrototypeOf(this, SushiAPIError.prototype);
  }

  public getCause(): string {
    return this.cause;
  }
}

// TODO: no API key needed now
export class MissingHeadersError extends SushiAPIError {
  constructor() {
    super({
      name: 'MissingHeadersError',
      cause: 'No Sushi API Key is configured. Set SushiConfig.API_KEY. For tests, modify test-config-overrides.test.ts.',
    });
  }
}

export class QuoteParamsError extends SushiAPIError {
  constructor(description: string) {
    super({
      name: 'QuoteParamsError',
      cause: description,
    });
  }
}

export class InvalidExchangeContractError extends SushiAPIError {
  constructor(to: string, exchangeAllowanceHolderAddress: string) {
    super({
      name: 'InvalidExchangeContractError',
      cause: `Invalid SushiSwap contract address: ${to} vs ${exchangeAllowanceHolderAddress}`,
    });
  }
}

export class InvalidExchangeContractChainError extends SushiAPIError {
  constructor(chain: string) {
    super({
      name: 'InvalidExchangeContractChainError',
      cause: `No Sushi Exchange contract address for chain ${chain}`,
    });
  }
}

export class NoWayError extends SushiAPIError {
  constructor() {
    super({
      name: 'NoWayError',
      cause: 'No route found for this trade.',
    });
  }
}

export class SwapQuoteError extends SushiAPIError {
  constructor(cause: string) {
    super({
      name: 'SwapQuoteError',
      cause: `Error fetching Sushi swap quote: ${cause}`,
    });
  }

  private static fromAxiosError(error: AxiosError<SushiAPIErrorData>): SwapQuoteError {
    const formattedError = SwapQuoteError.formatSushiApiError(error);
    return new SwapQuoteError(formattedError);
  }

  private static formatSushiApiError(error: AxiosError<SushiAPIErrorData>): string {
    if (!error.response) {
      return `Sushi API request failed: ${error.message}.`;
    }

    const { data } = error.response;

    if (data.name === 'TOKEN_NOT_SUPPORTED') {
      return 'One of the selected tokens is not supported Sushi.';
    }

    if (data.data?.details && data.data.details.length > 0) {
      const firstDetailsError = data.data.details[0];
      return `Sushi: ${firstDetailsError.field}:${firstDetailsError.reason}. ${data.name}.`;
    }

    return `Sushi API request failed: ${data.name}`;
  }

  static from(error: unknown): SwapQuoteError {
    if (error instanceof AxiosError) {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
      return SwapQuoteError.fromAxiosError(error);
    }
    if (error instanceof SushiAPIError) {
      return new SwapQuoteError(error.cause);
    }
    return new SwapQuoteError(error instanceof Error ? error.message : String(error));
  }
}