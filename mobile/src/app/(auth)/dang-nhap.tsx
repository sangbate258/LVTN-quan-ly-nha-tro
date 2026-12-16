// SCR-03
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button, FormError, FormStatus, Screen, TextField, theme } from '@/components/auth-ui';
import { Card } from '@/components/property-ui';
import { useAuthAction } from '@/hooks/use-auth-action';
import { authRequest, type LoginResult } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { readLastRole } from '@/lib/auth-storage';

export default function LoginScreen() {
  const router = useRouter();
  const { datLai } = useLocalSearchParams<{ datLai?: string }>();
  const { signIn, startOtp } = useAuth();
  const { busy, error, run } = useAuthAction();
  const [soDienThoai, setPhone] = useState('');
  const [matKhau, setPassword] = useState('');

  function submit() {
    void run(async () => {
      const vaiTroGanNhat = await readLastRole();
      const requestNewOtp = () =>
        authRequest<LoginResult>('/login', { soDienThoai, matKhau, vaiTroGanNhat });
      const result = await requestNewOtp();
      if (result.canXacMinhOtp) {
        startOtp(result, soDienThoai, requestNewOtp);
        setPassword('');
        router.push('/xac-minh-otp');
      } else {
        await signIn(result);
      }
    });
  }

  return (
    <Screen title="Đăng nhập" hideTitle centered>
      <View style={styles.brandBlock}>
        <View style={styles.brandIcon}>
          <SymbolView
            name={{ ios: 'house', android: 'home', web: 'home' }}
            size={28}
            tintColor={theme.color.white}
          />
        </View>
        <Text accessibilityRole="header" style={styles.brandTitle}>
          Quản lý nhà trọ
        </Text>
      </View>

      {datLai === '1' ? (
        <FormStatus message="Đã đặt lại mật khẩu. Hãy đăng nhập bằng mật khẩu mới." />
      ) : null}

      <Card>
        <TextField
          label="Số điện thoại"
          placeholder="Nhập số điện thoại"
          autoComplete="tel"
          keyboardType="phone-pad"
          value={soDienThoai}
          onChangeText={setPhone}
          editable={!busy}
        />
        <TextField
          label="Mật khẩu"
          placeholder="Nhập mật khẩu"
          autoComplete="current-password"
          secureTextEntry
          value={matKhau}
          onChangeText={setPassword}
          editable={!busy}
          onSubmitEditing={submit}
        />
        <FormError message={error} />
        <Button
          title={busy ? 'Đang đăng nhập…' : 'Đăng nhập'}
          disabled={busy}
          onPress={submit}
        />
        <Button
          title="Quên mật khẩu"
          variant="ghost"
          disabled={busy}
          onPress={() => router.push('/quen-mat-khau')}
        />
      </Card>

      <View style={styles.footerActions}>
        <Button
          title="Đăng ký tài khoản Chủ trọ"
          variant="soft"
          disabled={busy}
          onPress={() => router.push('/dang-ky')}
        />
        <Text style={styles.tenantHint}>
          Khách thuê đăng nhập bằng số điện thoại và mật khẩu do Chủ trọ cung cấp.
        </Text>
      </View>
    </Screen>
  );
}

const { color, space } = theme;
const styles = StyleSheet.create({
  brandBlock: {
    alignItems: 'center',
    gap: 6,
    paddingTop: space.small,
    paddingBottom: 4,
  },
  brandIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: color.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  brandTitle: {
    fontSize: 26,
    fontWeight: '700',
    letterSpacing: -0.4,
    color: color.text,
    textAlign: 'center',
  },
  footerActions: {
    gap: space.small,
  },
  tenantHint: {
    fontSize: 13,
    lineHeight: 19,
    color: color.subtle,
    textAlign: 'center',
    paddingHorizontal: space.xs,
  },
});
