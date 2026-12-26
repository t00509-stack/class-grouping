import { confirmDialog } from '../../ui/components';
import type { StudentId } from '../../core/types';
import type { RoomMeta } from '../../firebase/schema';

export interface RemoteContext {
  uid: string;
  code: string;
  roster: Record<StudentId, string>; // 本次出席名單
  absent: StudentId[];
  meta: RoomMeta;
  /** 模式模組的掛載點 */
  root: HTMLElement;
  /** 回到首頁；showResult：剛結束房間，直接打開最新的分組結果 */
  goHome: (showResult?: boolean) => void;
}

export function confirmEnd(): Promise<boolean> {
  return confirmDialog('結束房間後，問卷答案、志願和票數都會刪除，只保留最後的分組結果（之後可以在老師首頁打開或列印）。確定結束？', '結束房間');
}
