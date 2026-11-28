import { Redirect } from 'expo-router';

// Stack.Protected đưa người vừa đăng nhập tới "/(app)"; nhóm cần một route index để không rơi vào Unmatched Route.
export default function SignedInIndex() {
  return <Redirect href="/trang-chu" />;
}
