# Swing Stock Prototype

브라우저에서 바로 열 수 있는 단타/스윙 시뮬레이션 프로토타입입니다.

현재 구조는 정적 웹앱이라 Vercel에 바로 배포할 수 있습니다.

## 기능

- 1차, 2차, 3차 매수가 및 수량 입력
- 2차, 3차 기본 매수가 자동 제안
- 3차까지 매수 완료 가정 기준 손절가 자동 계산
- 손익비 2.5:1 기준 익절가 기본 세팅
- 종목별 수정 가능 카드와 브라우저 저장
- 원화/달러 통화 분리, USD/KRW 환율 수동 입력
- 종목명/메모 검색, 통화/상태 필터, 손익 기준 정렬
- 매수 수수료, 매도 수수료, 매도 세금 반영 순손익 계산
- 달러 손익의 원화 환산 손익 표시
- 성공/실패 및 수익금 요약

## 실행

정적 파일이라서 아래 둘 중 하나로 확인하면 됩니다.

1. 파일을 직접 열기: `index.html`
2. 간단한 로컬 서버 실행:

```bash
python3 -m http.server 8000
```

그 다음 브라우저에서 `http://localhost:8000` 접속

## Vercel 배포

이 프로젝트는 루트의 `index.html`, `script.js`, `style.css`를 그대로 정적 배포합니다.

### 방법 1. Vercel 웹에서 배포

1. GitHub 등에 프로젝트 업로드
2. Vercel에서 저장소 Import
3. Framework Preset은 `Other`
4. Build Command 비움
5. Output Directory 비움
6. Deploy

### 방법 2. Vercel CLI로 배포

```bash
npm i -g vercel
vercel
```

프로덕션 배포:

```bash
vercel --prod
```

## 현재 저장 방식

- 지금은 브라우저 `localStorage`에 저장됩니다.
- 그래서 프론트만 배포하면 사용자/브라우저별로 데이터가 따로 저장됩니다.
- 사용자별 공용 데이터 분리가 필요하면 다음 단계에서 DB와 인증을 붙여야 합니다.
