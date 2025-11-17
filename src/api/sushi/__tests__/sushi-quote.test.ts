import { NetworkName } from '@railgun-community/shared-models';
import { SushiQuote } from '../sushi-quote';
import * as SushiApi from '../sushi-fetch';
import chai from 'chai';
import sinon from 'sinon';
import chaiAsPromised from 'chai-as-promised';
import {
  RecipeERC20Amount,
  RecipeERC20Info,
} from '../../../models/export-models';
import { NoWayError } from '../errors';

chai.use(chaiAsPromised);
const { expect } = chai;

const networkName = NetworkName.Ethereum;
const runSushiQuoteTest = async (amount = '1000000000000000000') => {
  const sellERC20Amount: RecipeERC20Amount = {
    tokenAddress: '0x6b175474e89094c44da98b954eedeac495271d0f',
    decimals: 18n,
    isBaseToken: false,
    amount: BigInt(amount),
  };
  const buyERC20Info: RecipeERC20Info = {
    tokenAddress: '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2',
    decimals: 18n,
    isBaseToken: false,
  };

  const quote = await SushiQuote.getSwapQuote({
    networkName,
    sellERC20Amount,
    buyERC20Info,
    slippageBasisPoints: 100,
    isRailgun: true,
  });

  expect(typeof quote === 'object').to.be.true;
  expect(quote).to.haveOwnProperty('price');
  expect(quote).to.haveOwnProperty('spender');
  expect(quote).to.haveOwnProperty('sellTokenValue');
};

describe('sushi-quote', () => {
  let getSushiDataStub: sinon.SinonStub;
  before(() => {});

  it('Should fetch quotes from Sushi API', async () => {
    await runSushiQuoteTest();
  }).timeout(10000);

  it('Should fetch quotes from Sushi API with large volume request', async () => {
    await runSushiQuoteTest('0x1000000000000000000000');
  }).timeout(10000);

  it('Should fetch quotes from Sushi API with large volume request and fail', async () => {

    await expect(runSushiQuoteTest('0x10000000000000000000000000000000000000000'))
      .to.be.rejected;
  }).timeout(10000);

  it('Should error with no liquidity error when theres no liquidity for trade on ZeroXV2 API', async () => {
  
    const getZeroXV2DataStub = sinon.stub(SushiApi, 'getSushiData').resolves({
      liquidityAvailable: false,
      // Add other necessary properties to match the expected response structure
    });

    const noLiquidityErrMessage = new NoWayError().getCause();

    const sellERC20Amount: RecipeERC20Amount = {
      tokenAddress: '0x6b175474e89094c44da98b954eedeac495271d0f',
      decimals: 18n,
      isBaseToken: false,
      amount: BigInt('1000000000000000000'),
    };

    const buyERC20Info: RecipeERC20Info = {
      tokenAddress: '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2',
      decimals: 18n,
      isBaseToken: false,
    };

    try {
      await SushiQuote.getSwapQuote({
        networkName,
        sellERC20Amount,
        buyERC20Info,
        slippageBasisPoints: 100,
        isRailgun: true,
      });
    } catch(err) {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      expect((err as any).cause).to.contain(noLiquidityErrMessage);
    } finally {
      getZeroXV2DataStub.restore();
    }
  });
})