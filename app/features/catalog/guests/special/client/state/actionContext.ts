import { type State } from '@davstack/store';
import { type Selection } from '@heroui/table';

import { type specialGuestInitialState } from './initialState';

export type TSpecialGuestStoreActionContext = State<
	typeof specialGuestInitialState
> & {
	beverageTableAvailabilityDlcs: { set: (value: Selection) => void };
	foodTableAvailabilityDlcs: { set: (value: Selection) => void };
	foodTableCookerTypes: { set: (value: Selection) => void };
};
