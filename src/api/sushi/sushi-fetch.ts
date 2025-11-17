import { isDefined } from '@railgun-community/shared-models';
// import { ZeroXConfig } from '../../models';
import { MissingHeadersError } from './errors';
import axios from 'axios';
import { SUSHI_API_BASE_URL } from '../../models/constants';

type SearchParams = Record<string, any>;

export enum SushiApiEndpoint {
  GetSwapQuote = 'quote',
  GetSwapRoute = 'swap'
}

const getSearchSushiParams = (params?: SearchParams) => {
  const searchParams = new URLSearchParams(params);
  return searchParams.toString() ? `?${searchParams.toString()}` : '';
};

const createSushiUrl = (
  endpoint: SushiApiEndpoint,
  chainId: number,
  params?: SearchParams,
  version = 'v7'
) => {
  return `${SUSHI_API_BASE_URL}/${endpoint}/${version}/${chainId}${getSearchSushiParams(params)}`;
};

const createSushiHeaders = () => {
  return {}
  throw new MissingHeadersError();
};

export const createSushiUrlAndHeaders = (
  endpoint: SushiApiEndpoint,
  chainId: number,
  isRailgun: boolean,
  params?: SearchParams,
  version = 'v7'
) => {
//   const proxyDomain = ZeroXConfig.PROXY_API_DOMAIN;
//   if (isDefined(proxyDomain) && proxyDomain.length > 0) {
//     return {
//       url: createSushiProxyAPIUrl(proxyDomain, endpoint, isRailgun, params),
//       headers: {},
//     };
//   }
  const url = createSushiUrl(endpoint, chainId, params, version);
  const headers = createSushiHeaders();
  return {
    url,
    headers,
  };
};

// export const createSushiProxyAPIUrl = (
//   proxyDomain: string,
//   endpoint: SushiApiEndpoint,
//   isRailgun: boolean,
//   params?: SearchParams,
// ) => {
//   // this is unused for now, need to check 0x proxy code.
//   const route = isRailgun ? 'railgun' : 'public';
//   const url = `${proxyDomain}/0x/${route}/api/${endpoint}${getSearchSushiParams(
//     params,
//   )}`;
//   return url;
// };

export const getSushiData = async <T>(
  endpoint: SushiApiEndpoint,
  chainId: number,
  isRailgun: boolean,
  params?: SearchParams,
): Promise<T> => {
  const { url, headers } = createSushiUrlAndHeaders(
    endpoint,
    chainId,
    isRailgun,
    params,
  );
  const response = await axios.get(url, { headers });
  return response?.data;
};
