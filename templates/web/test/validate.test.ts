import test from 'node:test';
import assert from 'node:assert/strict';
import { validateMemo } from '../src/features/add-memo';

test('입력 규칙: 비었거나 너무 길면 문구를 돌려주고, 정상이면 null', () => {
  assert.equal(validateMemo('  '), '메모를 입력해 주세요');
  assert.equal(validateMemo('가'.repeat(101)), '메모는 100자까지 쓸 수 있습니다');
  assert.equal(validateMemo('회의 메모'), null);
});
