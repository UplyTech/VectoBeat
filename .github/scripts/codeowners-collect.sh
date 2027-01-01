#!/usr/bin/env bash
# Writes the wanted CODEOWNERS to $RUNNER_TEMP/CODEOWNERS.new: team, fixed owners and contributors with write access.
set -euo pipefail

DEFAULT=$(gh api "repos/$REPO" --jq .default_branch)
base="@$OWNER/$TEAM"
for u in $FIXED_USERS; do base="$base @$u"; done

# Beitragende: echte, existierende Nutzerkonten, keine Bots
writers=""; readers=""
while IFS=$'\t' read -r login _; do
  [ -n "$login" ] || continue
  gh api "users/$login" --silent 2>/dev/null || continue
  perm=$(gh api "repos/$REPO/collaborators/$login/permission" --jq .permission 2>/dev/null || echo none)
  case "$perm" in
    admin|maintain|write) writers="$writers $login" ;;
    *) readers="$readers $login" ;;
  esac
done < <(gh api "repos/$REPO/contributors?per_page=100" --paginate \
  --jq '.[] | select(.type=="User" and (.login|endswith("[bot]")|not)) | [.login,.contributions] | @tsv')

extra() {
  for w in $writers; do
    case " $FIXED_USERS " in *" $w "*) ;; *) printf ' @%s' "$w" ;; esac
  done
}

out=$(mktemp)
{
  echo "# Automatisch erzeugt von .github/workflows/codeowners-sync.yml. Nicht von Hand aendern."
  echo "# Team und feste Eigentuemer plus Beitragende mit Schreibrecht auf dieses Repo."
  echo "* $base$(extra)"
} > "$out"

# Pro Top-Level-Ordner: wer dort am meisten beigetragen hat (nur mit Schreibrecht)
while IFS= read -r dir; do
  [ -n "$dir" ] || continue
  top=$(gh api "repos/$REPO/commits?path=$dir&per_page=100" \
    --jq '.[] | .author.login // empty' 2>/dev/null | sort | uniq -c | sort -rn \
    | while read -r _ l; do
        case " $writers " in *" $l "*) echo "$l"; break ;; esac
      done || true)
  [ -n "$top" ] || continue
  case " $FIXED_USERS " in *" $top "*) continue ;; esac
  echo "/$dir/ $base @$top" >> "$out"
done < <(gh api "repos/$REPO/git/trees/$DEFAULT" --jq '.tree[] | select(.type=="tree") | .path' | grep -v '^\.' || true)

for r in $readers; do
  echo "# Beitragende ohne Schreibrecht: @$r" >> "$out"
done

cp "$out" "$RUNNER_TEMP/CODEOWNERS.new"
echo "DEFAULT=$DEFAULT" >> "$GITHUB_ENV"
