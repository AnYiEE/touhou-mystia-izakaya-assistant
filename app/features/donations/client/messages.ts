import { type TLocalizedMessageTable } from '@/shared/i18n/messages';

const DONATION_MESSAGES_ZH_CN = {
	'donation.apology':
		'对于使用过程中给您带来的打扰，我深感歉意。我知道玩家专心游戏时，弹窗可能会影响体验，因此提供了下方按钮，您可以暂时关闭此弹窗。希望这不会给您带来太大困扰，也感谢您一直以来的理解与支持。',
	'donation.appeal':
		'如果{shortName}对您的游戏体验有所帮助，欢迎通过捐赠支持项目持续运行和后续开发。捐赠完全自愿，即使不捐赠也不会影响现有功能。每一份支持，都是对我长期无偿开发和持续改进的认可。捐赠将用于支付服务器、AI服务等运行成本，也能让我继续维护和更新{shortName}。',
	'donation.close': '关闭弹窗',
	'donation.cost':
		'作为个人开发者，我已经无偿开发和维护{shortName}多年。为了让您随时打开{shortName}、查询最新内容并使用更多功能，我一直在维护网站、更新内容并完善功能，这需要持续投入大量时间和费用。即使不考虑我在改进{shortName}上投入的时间和精力，仅服务器、网络、域名、存储和AI服务等必要支出，每年也至少需要一万多元。',
	'donation.expense.ai': '每月100美元档位',
	'donation.expense.aiCost':
		'AI服务在支出中的占比也逐渐增大。在我还有工作的时候，AI费用还能报销一部分，负担会轻一些。从十二月开始，我已因岗位调整离职，目前仍在找工作，这部分报销也没有了。现在只能自费使用每月100美元档位，这一额度不足以覆盖日常开发和功能迭代所需的使用量，继续增加用量还会带来更多支出。',
	'donation.expense.aiRoleAfter':
		'等功能也因此能在较短时间内完成。如果完全由我自己从头编写，可能需要几年时间。',
	'donation.expense.aiRoleBefore':
		'近一年来，AI在开发中的使用明显增加。我主要用它进行代码分析、功能编写和问题排查。账号、跨设备同步以及',
	'donation.expense.amount': '一年基础支出（元）',
	'donation.expense.category.ai': 'AI服务',
	'donation.expense.category.computeNetwork': '计算与网络',
	'donation.expense.category.domains': '域名与解析',
	'donation.expense.category.storageMail': '存储与消息',
	'donation.expense.dns': '公网权威解析（个人版）',
	'donation.expense.domainMain': '域名（主站）',
	'donation.expense.domainSupport1': '域名（辅助服务1）',
	'donation.expense.domainSupport2': '域名（辅助服务2）',
	'donation.expense.ecs': '云服务器ECS（2C/4G/5Mbps）',
	'donation.expense.esaBasic': '边缘安全加速ESA（基础版）',
	'donation.expense.esaTraffic': '边缘安全加速流量包（ESA流量，1TB）',
	'donation.expense.funding':
		'除了AI之外，过去几年，服务器、域名、存储等网站运行费用也一直由我自己负担。为了减轻这些长期支出，我不得已上线了捐赠入口，并通过弹窗这种较为打扰的方式提醒大家。自六月份账号系统上线后，到12月初注册用户已超过5000人，目前每天仍会新增几十人，但实际捐赠的用户并不多。再加上目前没有工作，项目的资金压力更是雪上加霜。目前收到的捐赠与网站运行和后续开发的成本相比，仍有很大缺口。',
	'donation.expense.item': '项目',
	'donation.expense.jobReferral':
		'另外，我目前正在寻找前端开发、全栈开发和AI应用开发等相关岗位。如果您有合适的岗位、内推机会，或愿意帮我留意相关信息，欢迎通过{email}与我联系，非常感谢。',
	'donation.expense.mailPush': '邮件推送资源包',
	'donation.expense.networkAcceleration': '网络加速服务',
	'donation.expense.storage': '对象存储资源包（标准本地冗余存储，100GB）',
	'donation.expense.tableIntro':
		'以下是目前可预见的基础支出，实际运行中还可能出现临时扩容、故障处理等额外或突发费用：',
	'donation.expense.total': '合计',
	'donation.expense.worldMap': '世界地图',
	'donation.heading': '感谢您使用{name}！',
	'donation.introEarly':
		'您目前已经进行了{count}次互动。希望{shortName}所提供的顾客图鉴、料理搭配、食材查询等实用功能，能在您游玩《东方夜雀食堂》的过程中帮到您，让游玩过程更轻松、方便。',
	'donation.introMilestone':
		'您已经在{shortName}中进行了超过{count}次互动。经过一段时间的使用，我想您已经体会到{shortName}带来的便利——顾客图鉴、料理搭配、食材查询等实用功能。希望它在您游玩《东方夜雀食堂》的过程中真正帮到了您，让游玩过程更轻松、方便。',
	'donation.koFiButton': '通过Ko-fi支持',
	'donation.koFiPayment': '支持PayPal、借记卡和信用卡',
	'donation.nudge.body': '欢迎支持{shortName}日常运营',
	'donation.nudge.dismiss': '收起（{seconds}）',
	'donation.nudge.support': '支持一下',
	'donation.nudge.title': '这些功能帮到您了吗？',
	'donation.other.githubStar': '在GitHub上点个Star',
	'donation.other.qqGroup': '加入QQ群',
	'donation.remindLater': '{days}日内不再弹出',
} as const;

export type TDonationMessageKey = keyof typeof DONATION_MESSAGES_ZH_CN;
type TLocalizedDonationMessageKey = Exclude<
	TDonationMessageKey,
	'donation.expense.jobReferral'
>;

export const donationMessages = {
	en: {
		'donation.apology':
			'I am sorry for interrupting you while you play. This pop-up can be disruptive when you are focused on the game, so you can use the button below to close it for now. I hope it does not affect your experience too much, and thank you for your understanding and support.',
		'donation.appeal':
			'If {shortName} has helped you while playing, you are welcome to support its ongoing operation and future development with a donation. Donations are entirely voluntary, and choosing not to donate will not affect any existing features. Every contribution is an acknowledgment of the many years of unpaid development and continuous improvement behind the project. Donations will go toward running costs such as servers and AI services, and help me continue maintaining and updating {shortName}.',
		'donation.close': 'Close',
		'donation.cost':
			'As an individual developer, I have developed and maintained {shortName} free of charge for many years. To keep {shortName} available whenever you need it, keep its content up to date, and provide more useful features, I continue to invest substantial time and money in maintaining the site, updating content, and improving features. Even setting aside the time and effort I spend improving {shortName}, essential costs such as servers, networking, domains, storage, and AI services amount to more than CNY 10,000 per year.',
		'donation.expense.ai': 'US$100 monthly plan',
		'donation.expense.aiCost':
			'AI services also account for a growing share of the budget. When I was employed, part of the AI cost could be reimbursed, which made it easier to afford. Since December, I have been between jobs following a staffing change and am still looking for work, so that reimbursement is no longer available. I now pay for the US$100 monthly plan out of pocket, but it does not cover the usage needed for routine development and feature updates. Any additional usage would increase the cost further.',
		'donation.expense.aiRoleAfter':
			' features were also completed in a much shorter time as a result. If I had written everything from scratch myself, it could have taken years.',
		'donation.expense.aiRoleBefore':
			'My use of AI in development has increased noticeably over the past year. I mainly use it for code analysis, feature implementation, and troubleshooting. The account system, cross-device sync, and ',
		'donation.expense.amount': 'Annual base cost (CNY)',
		'donation.expense.category.ai': 'AI services',
		'donation.expense.category.computeNetwork': 'Compute and networking',
		'donation.expense.category.domains': 'Domains and DNS',
		'donation.expense.category.storageMail': 'Storage and messaging',
		'donation.expense.dns': 'Public authoritative DNS (Personal)',
		'donation.expense.domainMain': 'Domain (main site)',
		'donation.expense.domainSupport1': 'Domain (supporting service 1)',
		'donation.expense.domainSupport2': 'Domain (supporting service 2)',
		'donation.expense.ecs': 'Cloud server ECS (2C/4G/5Mbps)',
		'donation.expense.esaBasic': 'Edge Security Acceleration ESA (Basic)',
		'donation.expense.esaTraffic':
			'Edge Security Acceleration traffic package (ESA traffic, 1 TB)',
		'donation.expense.funding':
			'Beyond AI, I have also personally covered the server, domain, storage, and other website operating costs for the past few years. To reduce these ongoing expenses, I reluctantly added a donation option and use a pop-up to remind people, even though it can be intrusive. Since the account system launched in June, the site had more than 5,000 registered users by early December, and dozens more still register every day, but only a small number have actually donated. I am also currently out of work, which has added further strain to the project’s finances. Donations received so far remain far short of covering the cost of running the site and developing it further.',
		'donation.expense.item': 'Item',
		'donation.expense.mailPush': 'Email delivery package',
		'donation.expense.networkAcceleration': 'Network acceleration service',
		'donation.expense.storage':
			'Object Storage package (standard locally redundant storage, 100 GB)',
		'donation.expense.tableIntro':
			'The figures below are the base costs currently anticipated. Temporary scaling, incident response, and other additional or unexpected costs may also arise in operation:',
		'donation.expense.total': 'Total',
		'donation.expense.worldMap': 'world map',
		'donation.heading': 'Thank you for using {name}!',
		'donation.introEarly':
			'You have interacted with {shortName} {count} times so far. I hope the guest catalog, meal pairing, ingredient lookup, and other useful features provided by {shortName} can help you while you play Touhou Mystia’s Izakaya, making the game easier and more enjoyable.',
		'donation.introMilestone':
			'You have interacted with {shortName} more than {count} times. After using it for a while, I believe you have experienced the convenience of features such as the guest catalog, meal pairing, and ingredient lookup. I hope it has genuinely helped you while you play Touhou Mystia’s Izakaya, making the game easier and more enjoyable.',
		'donation.koFiButton': 'Support on Ko-fi',
		'donation.koFiPayment': 'PayPal, debit and credit cards accepted',
		'donation.nudge.body': 'Help cover {shortName}’s ongoing costs.',
		'donation.nudge.dismiss': 'Dismiss ({seconds})',
		'donation.nudge.support': 'Support',
		'donation.nudge.title': 'Were these features helpful?',
		'donation.other.githubStar': 'Star the project on GitHub',
		'donation.other.qqGroup': 'Join the QQ group',
		'donation.remindLater': 'Do not show again for {days} days',
	} as const satisfies Readonly<Record<TLocalizedDonationMessageKey, string>>,
	ja: {
		'donation.apology':
			'ゲーム中にポップアップでお邪魔してしまい申し訳ありません。集中しているときに表示されるとご迷惑かと思いますので、下のボタンから一時的に非表示にできます。ご理解とご支援に感謝いたします。',
		'donation.appeal':
			'{shortName}がゲームプレイの助けになっているようでしたら、運営の継続と今後の開発へのご支援を歓迎します。ご支援は任意であり、ご支援いただかない場合も、現在ご利用いただける機能に影響はありません。一つひとつのご支援が、長年にわたる無償開発と継続的な改善を評価していただいている証しになります。いただいたご支援は、サーバーやAIサービスなどの運用費に充て、{shortName}の維持・更新を続けるために活用します。',
		'donation.close': '閉じる',
		'donation.cost':
			'個人開発者として、私は長年{shortName}を無償で開発・運営してきました。いつでも{shortName}を開いて最新の内容を確認し、より多くの機能を使っていただけるよう、サイトの維持、コンテンツの更新、機能改善に継続して多くの時間と費用をかけています。{shortName}の改善に費やしている時間と労力を別にしても、サーバー、ネットワーク、ドメイン、ストレージ、AIサービスなどの必要経費だけで年間1万元以上かかります。',
		'donation.expense.ai': '月額100ドルプラン',
		'donation.expense.aiCost':
			'AIサービスの支出に占める割合も徐々に大きくなっています。以前は仕事をしていたため、AI費用の一部を経費として精算でき、負担を抑えられていました。12月からは仕事を離れ、現在は求職中です。そのため、この経費精算も受けられなくなりました。今は月額100ドルのプランを自費で利用していますが、日常的な開発や機能改善に必要な利用量をまかなうには足りません。利用量を増やせば、さらに費用がかかります。',
		'donation.expense.aiRoleAfter':
			'などの機能も、そのおかげで短期間で完成できました。すべてを自分一人で一から書いていたら、数年かかっていたかもしれません。',
		'donation.expense.aiRoleBefore':
			'この1年で、開発におけるAIの利用は明らかに増えました。主にコードの分析、機能の実装、問題の調査に使っています。アカウントシステム、端末間同期、そして',
		'donation.expense.amount': '年間の基本費用（元）',
		'donation.expense.category.ai': 'AIサービス',
		'donation.expense.category.computeNetwork': '計算・ネットワーク',
		'donation.expense.category.domains': 'ドメイン・DNS',
		'donation.expense.category.storageMail': 'ストレージ・メッセージ配信',
		'donation.expense.dns': '公開権威DNS（個人版）',
		'donation.expense.domainMain': 'ドメイン（メインサイト）',
		'donation.expense.domainSupport1': 'ドメイン（補助サービス1）',
		'donation.expense.domainSupport2': 'ドメイン（補助サービス2）',
		'donation.expense.ecs': 'クラウドサーバーECS（2C/4G/5Mbps）',
		'donation.expense.esaBasic':
			'エッジセキュリティアクセラレーションESA（ベーシック）',
		'donation.expense.esaTraffic':
			'エッジセキュリティアクセラレーション トラフィックパッケージ（ESAトラフィック、1TB）',
		'donation.expense.funding':
			'AI以外にも、過去数年間のサーバー、ドメイン、ストレージなどのサイト運営費は、すべて私が負担してきました。これらの継続的な費用を少しでも減らすため、やむを得ずご支援の窓口を設け、ポップアップでお知らせしています。この方法でご迷惑をおかけしていることは承知しています。6月にアカウントシステムを公開してから12月初旬までに登録ユーザーは5000人を超え、現在も毎日数十人が登録していますが、実際にご支援いただいた方は多くありません。さらに現在は仕事がないため、プロジェクトの資金面の負担は一層厳しくなっています。現時点でいただいたご支援は、サイト運営と今後の開発にかかる費用にはまだ遠く及びません。',
		'donation.expense.item': '項目',
		'donation.expense.mailPush': 'メール配信パッケージ',
		'donation.expense.networkAcceleration': 'ネットワーク高速化サービス',
		'donation.expense.storage':
			'オブジェクトストレージパッケージ（標準ローカル冗長ストレージ、100GB）',
		'donation.expense.tableIntro':
			'以下は現時点で見込める基本費用です。実際の運用では、一時的な増強、障害対応などの追加費用や突発的な費用が発生する場合があります：',
		'donation.expense.total': '合計',
		'donation.expense.worldMap': 'ワールドマップ',
		'donation.heading': '{name}をご利用いただきありがとうございます！',
		'donation.introEarly':
			'これまでに{count}回操作していただきました。{shortName}が提供するお客様図鑑、セットメニュー構成、食材検索などの機能が、『東方夜雀食堂』を遊ぶ際にお役立ちし、より快適で楽しいプレイにつながれば幸いです。',
		'donation.introMilestone':
			'{shortName}では{count}回以上操作していただきました。しばらく使っていただければ、お客様図鑑、セットメニュー構成、食材検索などの便利な機能を実感していただけたことと思います。『東方夜雀食堂』をプレイする中で本当にお役に立てていれば幸いです。',
		'donation.koFiButton': 'Ko-fiで寄付',
		'donation.koFiPayment':
			'PayPal、デビットカード、クレジットカードに対応',
		'donation.nudge.body': '{shortName}の運営へのご支援を歓迎します',
		'donation.nudge.dismiss': '閉じる（{seconds}）',
		'donation.nudge.support': '支援する',
		'donation.nudge.title': 'これらの機能はお役に立ちましたか？',
		'donation.other.githubStar': 'GitHubでプロジェクトにスターを付ける',
		'donation.other.qqGroup': 'QQグループに参加',
		'donation.remindLater': '{days}日間表示しない',
	} as const satisfies Readonly<Record<TLocalizedDonationMessageKey, string>>,
	ko: {
		'donation.apology':
			'게임을 즐기시는 중에 팝업으로 방해드려 죄송합니다. 집중하실 때 팝업이 불편하게 느껴질 수 있어 아래 버튼으로 잠시 닫으실 수 있습니다. 불편이 크지 않기를 바라며, 그동안 보내 주신 이해와 응원에 감사드립니다.',
		'donation.appeal':
			'{shortName}이(가) 게임 플레이에 도움이 되었다면, 서비스의 지속적인 운영과 향후 개발을 위해 후원해 주시면 감사하겠습니다. 후원은 전적으로 자발적이며, 후원하지 않으셔도 현재 이용 중인 기능에는 아무 영향이 없습니다. 후원 하나하나가 오랫동안 이어 온 무료 개발과 꾸준한 개선을 인정해 주시는 뜻입니다. 후원금은 서버와 AI 서비스 등 운영 비용에 사용되며, 제가 {shortName}을(를) 계속 유지·업데이트하는 데에도 도움이 됩니다.',
		'donation.close': '닫기',
		'donation.cost':
			'저는 개인 개발자로서 오랫동안 {shortName}을(를) 무료로 개발하고 운영해 왔습니다. 언제든 {shortName}에 접속해 최신 내용을 확인하고 더 많은 기능을 이용하실 수 있도록 사이트 유지, 콘텐츠 업데이트, 기능 개선에 계속 많은 시간과 비용을 들이고 있습니다. {shortName} 개선에 쏟는 시간과 노력을 제외하더라도 서버, 네트워크, 도메인, 스토리지, AI 서비스 등 필요한 비용만 매년 1만 위안 이상입니다.',
		'donation.expense.ai': '월 100달러 요금제',
		'donation.expense.aiCost':
			'AI 서비스가 차지하는 비용도 점차 커지고 있습니다. 직장을 다니던 때에는 AI 비용 일부를 경비로 처리할 수 있어 부담이 덜했습니다. 12월부터는 직무 조정으로 회사를 떠나 현재 구직 중이며, 이제 그 경비 지원도 받을 수 없습니다. 지금은 월 100달러 요금제를 전액 개인 비용으로 사용하고 있는데, 일상적인 개발과 기능 개선에 필요한 사용량을 감당하기에는 부족합니다. 사용량을 늘리면 비용도 더 늘어납니다.',
		'donation.expense.aiRoleAfter':
			' 등의 기능도 덕분에 비교적 짧은 기간에 완성할 수 있었습니다. 제가 처음부터 하나하나 직접 작성했다면 몇 년이 걸렸을 수도 있습니다.',
		'donation.expense.aiRoleBefore':
			'지난 1년 동안 개발 과정에서 AI 사용이 눈에 띄게 늘었습니다. 주로 코드 분석, 기능 구현, 문제 원인 파악에 활용합니다. 계정 시스템, 여러 기기 간 동기화, 그리고 ',
		'donation.expense.amount': '연간 기본 비용(위안)',
		'donation.expense.category.ai': 'AI 서비스',
		'donation.expense.category.computeNetwork': '컴퓨팅·네트워크',
		'donation.expense.category.domains': '도메인·DNS',
		'donation.expense.category.storageMail': '스토리지·메시징',
		'donation.expense.dns': '공인 권한 DNS(개인용)',
		'donation.expense.domainMain': '도메인(메인 사이트)',
		'donation.expense.domainSupport1': '도메인(보조 서비스 1)',
		'donation.expense.domainSupport2': '도메인(보조 서비스 2)',
		'donation.expense.ecs': '클라우드 서버 ECS(2C/4G/5Mbps)',
		'donation.expense.esaBasic': '엣지 보안 가속 ESA(기본형)',
		'donation.expense.esaTraffic':
			'엣지 보안 가속 트래픽 패키지(ESA 트래픽, 1TB)',
		'donation.expense.funding':
			'AI 외에도 지난 몇 년간 서버, 도메인, 스토리지 등 사이트 운영 비용은 계속 제가 직접 부담해 왔습니다. 이런 장기 비용을 줄이기 위해 어쩔 수 없이 후원 창구를 열었고, 다소 불편할 수 있는 팝업으로 알리고 있습니다. 6월에 계정 시스템을 출시한 뒤 12월 초까지 등록 사용자가 5000명을 넘었고 지금도 매일 수십 명씩 늘고 있지만, 실제로 후원해 주신 분은 많지 않습니다. 현재는 일자리가 없는 상황이라 프로젝트의 재정 부담이 더욱 커졌습니다. 지금까지 받은 후원은 사이트 운영과 향후 개발 비용을 감당하기에는 여전히 크게 부족합니다.',
		'donation.expense.item': '항목',
		'donation.expense.mailPush': '이메일 발송 패키지',
		'donation.expense.networkAcceleration': '네트워크 가속 서비스',
		'donation.expense.storage':
			'오브젝트 스토리지 패키지(표준 로컬 이중화, 100GB)',
		'donation.expense.tableIntro':
			'아래는 현재 예상할 수 있는 기본 비용입니다. 실제 운영 과정에서는 일시적인 증설, 장애 대응 등 추가 비용이나 예상치 못한 비용이 발생할 수 있습니다.',
		'donation.expense.total': '합계',
		'donation.expense.worldMap': '월드맵',
		'donation.heading': '{name} 이용에 감사드립니다!',
		'donation.introEarly':
			'지금까지 {count}회 기능을 이용하셨습니다. {shortName}이(가) 제공하는 손님 도감, 세트 메뉴 구성, 재료 검색 등의 기능이 『동방야작식당』을 플레이하실 때 더 편리하고 즐거운 플레이에 도움이 되기를 바랍니다.',
		'donation.introMilestone':
			'{shortName}에서 {count}회 이상 기능을 이용하셨습니다. 어느 정도 사용해 보시면서 손님 도감, 세트 메뉴 구성, 재료 검색 등 편리한 기능을 경험하셨으리라 생각합니다. 『동방야작식당』을 플레이하시는 동안 실제로 도움이 되었기를 바랍니다.',
		'donation.koFiButton': 'Ko-fi로 후원',
		'donation.koFiPayment': 'PayPal, 체크카드 및 신용카드 지원',
		'donation.nudge.body': '{shortName}의 운영을 위한 후원을 환영합니다.',
		'donation.nudge.dismiss': '닫기({seconds})',
		'donation.nudge.support': '후원하기',
		'donation.nudge.title': '이 기능들이 도움이 되셨나요?',
		'donation.other.githubStar': 'GitHub에서 프로젝트에 스타 추가하기',
		'donation.other.qqGroup': 'QQ 그룹 참여',
		'donation.remindLater': '{days}일 동안 다시 표시 안 함',
	} as const satisfies Readonly<Record<TLocalizedDonationMessageKey, string>>,
	'zh-CN': DONATION_MESSAGES_ZH_CN,
	'zh-TW': {
		'donation.apology':
			'對於使用過程中給您帶來的打擾，我深感歉意。我知道玩家專心遊戲時，彈窗可能會影響體驗，因此提供了下方按鈕，您可以暫時關閉此彈窗。希望這不會給您帶來太大困擾，也感謝您一直以來的理解與支持。',
		'donation.appeal':
			'如果{shortName}對您的遊戲體驗有所幫助，歡迎透過捐贈支持專案持續運作和後續開發。捐贈完全出於自願，即使不捐贈也不會影響現有功能。每一份支持，都是對我長期無償開發與持續改進的肯定。捐贈將用於支付伺服器、AI服務等營運成本，也能讓我繼續維護和更新{shortName}。',
		'donation.close': '關閉彈窗',
		'donation.cost':
			'作為個人開發者，我已經無償開發和維護{shortName}多年。為了讓您隨時開啟{shortName}、查詢最新內容並使用更多功能，我一直維護網站、更新內容並完善功能，這需要持續投入大量時間和費用。即使不考慮我在改進{shortName}上投入的時間和精力，僅伺服器、網路、網域、儲存和AI服務等必要支出，每年也至少需要人民幣一萬多元。',
		'donation.expense.ai': '每月100美元方案',
		'donation.expense.aiCost':
			'AI服務在支出中的佔比也逐漸提高。我還有工作時，AI費用還能核銷一部分，負擔會輕一些。從十二月開始，我因職務調整離職，目前仍在找工作，這部分費用補助也沒有了。現在只能自費使用每月100美元方案，這個額度不足以涵蓋日常開發和功能迭代所需的使用量，繼續增加用量還會帶來更多支出。',
		'donation.expense.aiRoleAfter':
			'等功能也因此能在較短時間內完成。如果完全由我自己從頭撰寫，可能需要幾年時間。',
		'donation.expense.aiRoleBefore':
			'近一年來，AI在開發中的使用明顯增加。我主要用它進行程式碼分析、功能撰寫和問題排查。帳號、跨裝置同步以及',
		'donation.expense.amount': '年度基本支出（人民幣）',
		'donation.expense.category.ai': 'AI服務',
		'donation.expense.category.computeNetwork': '運算與網路',
		'donation.expense.category.domains': '網域與DNS',
		'donation.expense.category.storageMail': '儲存與訊息推送',
		'donation.expense.dns': '公用權威DNS（個人版）',
		'donation.expense.domainMain': '網域（主站）',
		'donation.expense.domainSupport1': '網域（輔助服務1）',
		'donation.expense.domainSupport2': '網域（輔助服務2）',
		'donation.expense.ecs': '雲端伺服器ECS（2C/4G/5Mbps）',
		'donation.expense.esaBasic': '邊緣安全加速ESA（基礎版）',
		'donation.expense.esaTraffic': '邊緣安全加速流量包（ESA流量，1TB）',
		'donation.expense.funding':
			'除了AI之外，過去幾年，伺服器、網域、儲存等網站營運費用也一直由我自行負擔。為了減輕這些長期支出，我不得已上線捐贈入口，並透過彈窗這種較為打擾的方式提醒大家。自六月帳號系統上線後，到12月初註冊使用者已超過5000人，目前每天仍會新增數十人，但實際捐贈的使用者並不多。再加上目前沒有工作，專案的資金壓力更是雪上加霜。目前收到的捐贈與網站營運和後續開發的成本相比，仍有很大缺口。',
		'donation.expense.item': '項目',
		'donation.expense.mailPush': '郵件推送資源包',
		'donation.expense.networkAcceleration': '網路加速服務',
		'donation.expense.storage': '物件儲存資源包（標準本地備援儲存，100GB）',
		'donation.expense.tableIntro':
			'以下是目前可預見的基本支出，實際運作中還可能出現臨時擴充容量、故障處理等額外或突發費用：',
		'donation.expense.total': '合計',
		'donation.expense.worldMap': '世界地圖',
		'donation.heading': '感謝您使用{name}！',
		'donation.introEarly':
			'您目前已經進行了{count}次互動。希望{shortName}所提供的顧客圖鑑、套餐搭配、食材查詢等實用功能，能在您遊玩《東方夜雀食堂》的過程中幫到您，讓遊玩過程更輕鬆、方便。',
		'donation.introMilestone':
			'您已經在{shortName}中進行了超過{count}次互動。經過一段時間的使用，我想您已經體會到{shortName}帶來的便利——顧客圖鑑、套餐搭配、食材查詢等實用功能。希望它在您遊玩《東方夜雀食堂》的過程中真正幫到了您，讓遊玩過程更輕鬆、方便。',
		'donation.koFiButton': '透過Ko-fi支持',
		'donation.koFiPayment': '支援PayPal、金融卡和信用卡',
		'donation.nudge.body': '歡迎支持{shortName}日常營運',
		'donation.nudge.dismiss': '收起（{seconds}）',
		'donation.nudge.support': '支持一下',
		'donation.nudge.title': '這些功能幫到您了嗎？',
		'donation.other.githubStar': '在GitHub上點個Star',
		'donation.other.qqGroup': '加入QQ群',
		'donation.remindLater': '{days}日內不再彈出',
	} as const satisfies Readonly<Record<TLocalizedDonationMessageKey, string>>,
} as const satisfies TLocalizedMessageTable<TDonationMessageKey>;
