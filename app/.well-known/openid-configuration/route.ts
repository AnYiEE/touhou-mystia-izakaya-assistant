import { NextResponse } from 'next/server';

import { createOAuthDiscoveryDocument } from '@/features/account/oauth/server/discovery';
import { checkAccountFeatureRouteResponse } from '@/features/account/server/http/routeGuards';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
	const featureResponse = await checkAccountFeatureRouteResponse();
	if (featureResponse !== null) {
		return featureResponse;
	}

	const response = NextResponse.json(createOAuthDiscoveryDocument());
	response.headers.set('Access-Control-Allow-Origin', '*');
	response.headers.set('Cache-Control', 'public, max-age=300');

	return response;
}
