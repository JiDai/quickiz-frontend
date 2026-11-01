import '~/instrument';

import { useTranslation } from 'react-i18next';

import render from '~app/render';

import '~/i18n/lang';
import '~/styles/globals.css';

const App = () => {
	const { t } = useTranslation();

	return (
		<div className="px-4 py-6 flex flex-col items-center gap-3.5 text-center">
			<div
				className="w-[52px] h-[52px] rounded-full flex items-center justify-center text-[24px]"
				style={{
					background: 'linear-gradient(135deg, rgba(145,70,255,0.3), rgba(0,210,255,0.15))',
					border: '1px solid rgba(145,70,255,0.3)',
				}}
			>
				📱
			</div>
			<div>
				<p className="text-[15px] font-black text-foreground">
					{t('Mobile version not available')}
				</p>
				<p className="text-[12px] text-muted-foreground mt-1.5 leading-relaxed">
					{t('Quickiz cannot be played on mobile yet. Join the quiz from a computer.')}
				</p>
			</div>
		</div>
	);
};

render(<App />);
