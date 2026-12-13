import type { DealSearchInput, TravelDeal } from '../../types/deals';

export interface DealProvider {
  searchDeals(input: DealSearchInput): Promise<TravelDeal[]>;
}
