const EMAIL_MASK = '***';

function maskEmailPart(value: string) {
	if (value.length === 0) {
		return EMAIL_MASK;
	}

	const firstCharacter = value.at(0) ?? '';
	const lastCharacter = value.at(-1) ?? '';
	return value.length >= 4
		? `${firstCharacter}${EMAIL_MASK}${lastCharacter}`
		: `${firstCharacter}${EMAIL_MASK}`;
}

function getEmailParts(value: string) {
	const trimmedValue = value.trim();
	const atIndex = trimmedValue.lastIndexOf('@');
	if (
		atIndex <= 0 ||
		atIndex !== trimmedValue.indexOf('@') ||
		atIndex === trimmedValue.length - 1
	) {
		return null;
	}

	const localPart = trimmedValue.slice(0, atIndex);
	const domainLabels = trimmedValue.slice(atIndex + 1).split('.');
	if (
		localPart.length === 0 ||
		domainLabels.length < 2 ||
		domainLabels.some((label) => label.length === 0)
	) {
		return null;
	}

	const [domainName, ...domainSuffixLabels] = domainLabels;
	if (domainName === undefined || domainName.length === 0) {
		return null;
	}

	return { domainName, domainSuffixLabels, localPart };
}

export function maskEmailAddress(value: string) {
	const parts = getEmailParts(value);
	if (parts === null) {
		return EMAIL_MASK;
	}

	const { domainName, domainSuffixLabels, localPart } = parts;
	const domainSuffix =
		domainSuffixLabels.length === 0
			? ''
			: `.${domainSuffixLabels.join('.')}`;
	if (localPart.length > domainName.length) {
		return `${maskEmailPart(localPart)}@${domainName}${domainSuffix}`;
	}

	return `${localPart}@${maskEmailPart(domainName)}${domainSuffix}`;
}

export function maskEmailLikeIdentifier(value: string) {
	return getEmailParts(value) === null ? value : maskEmailAddress(value);
}
