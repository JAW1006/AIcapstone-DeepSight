package com.inspection.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * 검사 이력 보관기간 자동 정리 스케줄러.
 *
 * <p>매일 03:00 (서버 로컬 시각)에 실행되며,
 * {@code inspection.retention-days} 프로퍼티로 지정된 일수보다 오래된
 * 검사 이력과 결함 상세를 함께 삭제한다 (기본 60일).
 *
 * <p>스케줄링은 {@link com.inspection.InspectionApplication}의
 * {@code @EnableScheduling}으로 활성화된다.
 */
@Component
@Slf4j
@RequiredArgsConstructor
public class InspectionRetentionScheduler {

    private final InspectionService inspectionService;

    @Value("${inspection.retention-days:60}")
    private int retentionDays;

    /**
     * 매일 새벽 3시에 보관기간 초과 데이터 정리.
     * cron: 초 분 시 일 월 요일
     */
    @Scheduled(cron = "0 0 3 * * *")
    public void purgeOldInspections() {
        log.info("[검사 이력 정리] 시작 — 보관기간 {}일", retentionDays);
        try {
            int deleted = inspectionService.deleteOlderThanDays(retentionDays);
            log.info("[검사 이력 정리] 완료 — {}건 삭제", deleted);
        } catch (Exception e) {
            log.error("[검사 이력 정리] 실패: {}", e.getMessage(), e);
        }
    }
}
