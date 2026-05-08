# DeepSight — PCB Edge Vision Inspection Station

라즈베리파이 5 기반 탁상형 PCB 결함 검사 스테이션 (Monorepo)

## 아키텍처

```
[Raspberry Pi 5]              [Windows PC: Spring Boot :8080]    [Windows PC: React :5173]
  웹캠 + YOLO          ──POST/JSON──▶  MySQL 저장             ◀── 5초 폴링 ──  대시보드
  FastAPI :8000                              ▲                                  ▲
  + 터치 키오스크 UI (/)                     │                                  │
                                  ◀── WebSocket /ws/edge ── 검사 명령 ──────────┘
```

- **엣지 (Pi 5, Python 3.11)**: 웹캠으로 PCB 캡처 → YOLOv8 2-stage 검사 (피듀셜 정렬 → 결함 탐지) → JSON으로 백엔드 전송
- **백엔드 (Java 17 / Spring Boot 3.3 / MySQL)**: 검사 이력 저장, REST API 제공, 엣지 디바이스 WebSocket 제어
- **프론트 (React 18 / Vite / Tailwind)**: 실시간 대시보드, 검사 이력 관리, 설정

## 주요 기능

- **2-Stage 검사 파이프라인**: 피듀셜 마크 정렬 → 회전 보정 → 결함(단선/까짐) 탐지
- **터치스크린 키오스크 UI**: Pi 본체 화면에서 "검사 시작" 한 번으로 검사 → PASS는 초록 화면, FAIL은 빨간 화면 + 결함 이유 표시
- **실시간 대시보드**: 통계 카드 + 도넛/막대/추이 차트 + 최근 15건 피드 (5초 폴링)
- **검사 이력 관리**: 날짜·결과 필터, 행별/기간별/전체 삭제, CSV 내보내기, 결함 바운딩박스 뷰어
- **자동 데이터 정리**: 60일 보관 후 매일 03:00 자동 삭제 스케줄러 (보관기간 설정 가능)
- **설정 페이지**: 시스템 정보·디바이스 상태·다크/라이트 테마 토글
- **GPIO 알람**: 부저 + 초록/빨강 LED 즉시 점등

## 디렉토리 구조

```
AiCapstoneV2/
├── docs/                      # 설치·실행·시연 가이드 (00~10번)
├── edge/                      # 라즈베리파이 5 (Python)
│   ├── main.py                # FastAPI 진입점 + 검사 파이프라인
│   ├── api/
│   │   ├── router.py          # /edge/* 엔드포인트
│   │   ├── sender.py          # Spring Boot로 결과 POST
│   │   └── static/            # 터치 키오스크 UI (HTML/CSS/JS)
│   ├── inference/             # YOLO 추론·정렬 보정
│   ├── capture/               # 웹캠 제어
│   ├── ws/                    # 백엔드 WebSocket 클라이언트
│   ├── runtime/               # 검사 트리거·자동 모드
│   └── weights/best.pt        # YOLO 가중치 (git 제외)
├── backend/                   # Java 17 / Spring Boot 3.3
│   └── src/main/java/com/inspection/
│       ├── controller/        # REST + 엣지 제어 API
│       ├── service/           # 비즈니스 로직 + 보관기간 정리 스케줄러
│       ├── domain/entity/     # InspectionLog, DefectDetail (JPA)
│       ├── dto/               # 요청/응답 DTO
│       ├── repository/        # JPA + 커스텀 삭제 쿼리
│       ├── ws/                # 엣지 디바이스 WebSocket
│       └── global/            # CORS, 전역 예외
└── frontend/                  # React 18 / Vite / Tailwind
    └── src/
        ├── pages/             # Dashboard / History / BoardReference / Settings
        ├── components/        # dashboard·inspection·common
        ├── hooks/             # React Query 훅 + useTheme
        ├── api/               # Axios 클라이언트
        └── types/             # TypeScript 타입
```

## 빠른 시작 — Docker Compose (권장)

```bash
git clone https://github.com/JAW1006/AIcapstone-DeepSight.git
cd AIcapstone-DeepSight
docker compose up --build
```

이 한 줄로 `mysql + backend + frontend` 세 서비스가 뜹니다. 엣지(`edge`)는 라즈베리파이에서 별도 실행.

| 서비스 | 접속 URL |
|---|---|
| React 대시보드 | http://localhost:5173 |
| Spring Boot API | http://localhost:8080 |
| MySQL | localhost:3307 |
| 엣지 FastAPI (Pi) | http://`<pi-ip>`:8000 |
| **터치 UI (Pi)** | http://`<pi-ip>`:8000/ |

중지: `docker compose down` / 데이터까지 초기화: `docker compose down -v`

## 개별 실행 (개발 환경)

```bash
# 백엔드 (Java 17, Maven 필요)
cd backend && mvn spring-boot:run            # :8080

# 프론트 (Node 18+, pnpm 또는 npm)
cd frontend && npm install && npm run dev    # :5173

# 엣지 (라즈베리파이 SSH 접속 후)
cd edge
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000
```

엣지 환경설정은 `edge/.env.example`을 `.env`로 복사 후 수정:
```bash
SERVER_BASE_URL=http://<windows-pc-ip>:8080
CAMERA_DEVICE_INDEX=1
YOLO_WEIGHTS_PATH=weights/best.pt
```

## 터치 UI (라즈베리파이 키오스크)

엣지 디바이스의 `/` 경로가 키오스크 화면입니다 — Pi에 연결된 터치스크린에서 Chromium 키오스크 모드로 사용.

```bash
chromium-browser --kiosk --noerrdialogs http://localhost:8000/
```

화면 흐름:
- 대기 화면 → **검사 시작** 버튼 → 검사 중 스피너 → 결과 화면
- **PASS**: 초록 "정상" / **FAIL**: 빨간 "불량" + 결함 종류 (예: "단선 · 까짐 2") + 화면 깜빡임 / **SKIPPED**: 주황
- 결함 미검출에 정렬만 실패하면 **"기판 기울어짐 (3.4°)"** 표시
- 빈 곳 터치 또는 "화면 닫기" → 대기 화면 복귀

검사 결과는 자동으로 Spring Boot로 전송 → React 대시보드에 5초 안에 반영됩니다.

## REST API 엔드포인트

### Spring Boot (`:8080`)
| Method | URL | 설명 |
|---|---|---|
| POST | `/api/inspections` | 엣지 검사 결과 수신 |
| GET | `/api/inspections` | 전체 이력 |
| GET | `/api/inspections/{id}` | 단건 상세 |
| GET | `/api/inspections/recent?limit=N` | 최근 N건 |
| GET | `/api/inspections/stats` | 통계 요약 |
| GET | `/api/inspections/stats/fail-rate-trend` | 월/주별 불량률 추이 |
| GET | `/api/inspections/period?from=&to=` | 기간 필터 조회 |
| DELETE | `/api/inspections` | 전체 삭제 |
| DELETE | `/api/inspections/{id}` | 단건 삭제 |
| DELETE | `/api/inspections/period?from=&to=` | 기간 삭제 |
| WS | `/ws/edge` | 엣지 디바이스 실시간 제어 채널 |

### Edge FastAPI (`:8000`)
| Method | URL | 설명 |
|---|---|---|
| GET | `/` | 터치 키오스크 UI |
| GET | `/edge/health` | 헬스체크 |
| GET | `/edge/status` | 카메라/YOLO/서버 상태 |
| POST | `/edge/inspect/trigger` | 수동 검사 1회 |
| POST | `/edge/inspect/upload` | 이미지 업로드 후 검사 |
| POST | `/edge/inspect/auto/start` | 자동 연속 검사 시작 |
| POST | `/edge/inspect/auto/stop` | 자동 연속 검사 중지 |
| GET | `/captures/{filename}` | 캡처 이미지 조회 |

## 데이터 보관 정책

`backend/src/main/resources/application.yml`:
```yaml
inspection:
  retention-days: 60     # 60일 이상 된 검사 이력은 매일 03:00 자동 삭제
```

수동으로 즉시 정리하려면 대시보드 "검사 이력" 페이지의 **전체 삭제** 또는 **기간 삭제** 버튼 사용.

## 기술 스택

| 레이어 | 기술 |
|---|---|
| 엣지 | Python 3.11, FastAPI, Uvicorn, OpenCV, Ultralytics YOLOv8, gpiozero, websockets |
| 백엔드 | Java 17, Spring Boot 3.3, Spring Data JPA, MySQL 8, WebSocket, Lombok |
| 프론트 | React 18, Vite, TypeScript, Tailwind CSS, Recharts, React Query (TanStack v5), Axios |

## 문서 목록

> **처음이라면 [00. 빠른 시작](docs/00_빠른시작.md)부터.**

| 문서 | 읽어야 할 때 |
|---|---|
| [00. 빠른 시작](docs/00_빠른시작.md) | **처음 시작할 때** |
| [01. 프로젝트 구조](docs/01_프로젝트_구조.md) | 시스템 아키텍처 파악 |
| [02. Windows 설치/실행](docs/02_Windows_설치_실행.md) | PC 개발환경 세팅 |
| [03. 라즈베리파이 설정](docs/03_라즈베리파이_설정.md) | Pi SSH/카메라/GPIO/systemd |
| [04. GitHub 워크플로우](docs/04_GitHub_워크플로우.md) | 코드 동기화 |
| [05. 데이터셋 & 학습](docs/05_데이터셋_학습_파이프라인.md) | 모델 학습 준비 |
| [06. 하드웨어 준비물](docs/06_하드웨어_준비물.md) | BOM·GPIO 배선 |
| [07. 통합 테스트](docs/07_통합테스트_체크리스트.md) | 전체 동작 확인 |
| [08. 트러블슈팅](docs/08_트러블슈팅.md) | **에러 났을 때** |
| [09. 결함 데이터 합성](docs/09_결함_데이터_합성_방법.md) | 학습 데이터 부족 시 |
| [10. 시연 가이드](docs/10_시연_가이드.md) | **발표/시연 전** |
