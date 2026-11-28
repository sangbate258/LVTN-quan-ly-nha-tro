// SCR-05
import { Redirect, useRouter } from 'expo-router';

import { Screen } from '@/components/auth-ui';
import { OtpForm } from '@/components/otp-form';
import { useAuth } from '@/lib/auth';

export default function OtpScreen() {
  const router = useRouter();
  const { otp, setOtp, setResetToken, signIn } = useAuth();

  if (!otp) return <Redirect href="/" />;
  return (
    <Screen title="Xác minh số điện thoại">
      <OtpForm
        key={otp.otpToken}
        challenge={otp}
        onChallengeChange={setOtp}
        submitTitle="Xác minh"
        onRestart={() => router.dismissTo(otp.returnTo)}
        onVerified={async (result) => {
          if ('resetToken' in result) {
            setResetToken(result.resetToken);
            router.dismissTo('/quen-mat-khau');
          } else {
            await signIn(result);
          }
        }}
      />
    </Screen>
  );
}
