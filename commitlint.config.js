// Commit messages follow Conventional Commits: `type(scope): subject`, e.g.
//   feat(camera): thêm nút bật đèn flash
//   fix(editor): giữ ảnh xem trước khi đổi bộ lọc
// Types: feat, fix, perf, refactor, style, docs, test, build, ci, chore, revert.
// The subject must not start with a capital letter (config-conventional's subject-case rule).
export default {
  extends: ['@commitlint/config-conventional'],
}
