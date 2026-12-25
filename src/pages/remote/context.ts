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
  /** 結束房間後回到首頁 */
  goHome: () => void;
}

export function confirmEnd(): Promise<boolean> {
  return confirmDialog('結束房間後，問卷答案、志願和票數都會刪除，只保留最後的分組結果。確定結束？', '結束房間');
}
