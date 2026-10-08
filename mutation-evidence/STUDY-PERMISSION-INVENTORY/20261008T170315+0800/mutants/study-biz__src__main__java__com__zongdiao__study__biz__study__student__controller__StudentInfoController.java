package com.zongdiao.study.biz.study.student.controller;

import com.zongdiao.study.api.common.dto.PageReqDto;
import com.zongdiao.study.api.common.vo.PageResVo;
import com.zongdiao.study.api.study.knowledge.vo.KnowledgeGraphNodeVo;
import com.zongdiao.study.api.study.student.dto.*;
import com.zongdiao.study.api.study.student.entity.StudentInfo;
import com.zongdiao.study.api.study.student.vo.*;
import com.zongdiao.study.biz.study.student.dto.StudentWxMobileLoginDto;
import com.zongdiao.study.biz.study.student.service.ErrorBookAiAdviceService;
import com.zongdiao.study.biz.study.student.service.KnowledgePointAiAdviceService;
import com.zongdiao.study.biz.study.student.service.StudentInfoServiceImpl;
import com.zongdiao.study.biz.study.student.service.StudyReportAdviceService;
import com.zongdiao.study.biz.study.student.service.StudyStageNoticeService;
import com.zongdiao.study.common.core.util.R;
import com.zongdiao.study.common.security.base.StudentUser;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

/**
 * 学员信息管理
 *
 * @author e
 * @date 2025/04/28
 */
@RestController
@RequiredArgsConstructor
@RequestMapping("/student")
public class StudentInfoController {

	private final StudentInfoServiceImpl studentInfoService;

	private final StudyStageNoticeService studyStageNoticeService;

	private final StudyReportAdviceService studyReportAdviceService;

	private final ErrorBookAiAdviceService errorBookAiAdviceService;

	private final KnowledgePointAiAdviceService knowledgePointAiAdviceService;

	/**
	 * 手机号验证码登录
	 * @param dto 学员手机号登入dto
	 * @return 响应信息主体
	 */
	@PostMapping("/mobile_login")
	public R<String> mobileLogin(@Validated @RequestBody StudentMobileLoginDto dto) {
		return R.ok(studentInfoService.mobileLogin(dto));
	}

	/**
	 * 微信手机号一键登录
	 * @param dto 学员微信手机号登入dto
	 * @return 响应信息主体
	 */
	@PostMapping("/wx_mobile_login")
	public R<String> wxMobileLogin(@Validated @RequestBody StudentWxMobileLoginDto dto) {
		return R.ok(studentInfoService.wxMobileLogin(dto));
	}

	/**
	 * 手机号密码登录
	 * @param dto 学员密码登入dto
	 * @return 响应信息主体
	 */
	@PostMapping("/pwd_login")
	public R<String> pawdLogin(@Validated @RequestBody StudentPasswordLoginDto dto) {
		return R.ok(studentInfoService.pawdLogin(dto));
	}

	/**
	 * 当前学员信息
	 * @return 响应信息主体
	 */
	@GetMapping("/current_info")
	public R<StudentUser> getCurrentStudentInfo() {
		return R.ok(studentInfoService.getCurrentStudentInfo());
	}

	/**
	 * 学员信息分页
	 * @param pageReqDto 分页请求dto
	 * @param mobile 手机号
	 * @return 响应信息主体
	 */
	@GetMapping("/page")
	@PreAuthorize("hasAuthority('student_view')")
	public R<PageResVo<StudentVo>> getStudentInfoPage(PageReqDto<StudentInfo> pageReqDto, String mobile) {
		return R.ok(studentInfoService.getStudentInfoPage(pageReqDto.toPlusPage(), mobile));
	}

	/**
	 * 学员信息
	 * @param studentId 学员id
	 * @return 响应信息主体
	 */
	@GetMapping("/{studentId:\\d+}")
	@PreAuthorize("hasAuthority('student_view')")
	public R<StudentVo> getStudentInfo(@PathVariable Long studentId) {
		return R.ok(studentInfoService.getStudentInfo(studentId));
	}

	/**
	 * 检查访问有效期
	 * @return 响应信息主体
	 */
	@GetMapping("/check_date")
	public R<Boolean> checkAccessValidityPeriod() {
		return R.ok(studentInfoService.checkAccessValidityPeriod());
	}

	/**
	 * 检查是否设置了密码
	 * @return 响应信息主体
	 */
	@GetMapping("/check_password")
	public R<Boolean> checkPassvalue() {
		return R.ok(studentInfoService.checkPassvalue());
	}

	/**
	 * 学员最后一次学习信息
	 * @param courseCode 课程编码
	 * @return 响应信息主体
	 */
	@GetMapping("/last_study/{courseCode}")
	public R<StudentLastStudyVo> getStudentLastStudyInfo(@PathVariable String courseCode) {
		return R.ok(studentInfoService.getStudentLastStudyInfo(courseCode));
	}

	/**
	 * 学员学习图谱信息
	 * @param knowledgeId 知识id
	 * @param knowledgePointFlag 是否有知识点
	 * @return 响应信息主体
	 */
	@GetMapping("/study_graph/{knowledgeId}/{knowledgePointFlag}")
	public R<List<KnowledgeGraphNodeVo>> getStudentStudyGraphInfo(@PathVariable Long knowledgeId,
																  @PathVariable Boolean knowledgePointFlag) {
		return R.ok(studentInfoService.getStudentStudyGraphInfo(knowledgeId, knowledgePointFlag));
	}

	/**
	 * 学员学习明细
	 * @param knowledgeId 知识id
	 * @return 响应信息主体
	 */
	@GetMapping("/study_details/{knowledgeId}")
	public R<StudentStudyDetailsVo> getStudentStudyDetails(@PathVariable Long knowledgeId) {
		return R.ok(studentInfoService.getStudentStudyDetails(knowledgeId));
	}

	/**
	 * 学员学习知识点信息
	 * @param knowledgePointId 知识点id
	 * @return 响应信息主体
	 */
	@GetMapping("/study_knowledge_point/{knowledgePointId}")
	public R<StudentStudyKnowledgePointVo> getStudentStudyKnowledgePointInfo(
		@PathVariable Long knowledgePointId) {
		return R.ok(studentInfoService.getStudentStudyKnowledgePointInfo(knowledgePointId));
	}

	/**
	 * 学员知识点 AI 学习建议。
	 *
	 * <p>知识点统计和确定性规则由系统提供，AI 只返回解释、易错提醒和学习建议；
	 * 结果由后端校验并按学员、知识点保存复用。</p>
	 *
	 * @param knowledgePointId 知识点id
	 * @return 知识点 AI 学习建议
	 */
	@GetMapping("/knowledge_point_ai_advice/{knowledgePointId}")
	public R<StudentKnowledgePointAiAdviceVo> getKnowledgePointAiAdvice(
		@PathVariable Long knowledgePointId) {
		return R.ok(knowledgePointAiAdviceService.getKnowledgePointAiAdvice(knowledgePointId));
	}

	/**
	 * 学员知识树
	 * @param courseCode 课程编码
	 * @return 响应信息主体
	 */
	@GetMapping("/knowledge_tree/{courseCode}")
	public R<List<StudentKnowledgePointTreeVo>> geStudentKnowledgeTree(@PathVariable String courseCode) {
		return R.ok(studentInfoService.geStudentKnowledgeTree(courseCode));
	}

	/**
	 * 学员学习路径当前阶段
	 * @param courseCode 课程编码
	 * @return 响应信息主体
	 */
	@GetMapping("/study_stage/{courseCode}")
	public R<StudentStudyStageVo> getStudentStudyStage(@PathVariable String courseCode) {
		return R.ok(studentInfoService.getStudentStudyStage(courseCode));
	}

	/**
	 * 学员课程学习路径 AI 通知。
	 *
	 * <p>stage 仍由 StudentInfoServiceImpl 固定规则计算，AI 只返回通知正文。
	 * AI 失败时返回业务失败，由小程序展示失败提示和重试入口。</p>
	 *
	 * @param courseCode 课程编码
	 * @return 学习路径 AI 通知
	 */
	@GetMapping("/study_stage_notice/{courseCode}")
	public R<StudentStudyStageNoticeVo> getStudentStudyStageNotice(@PathVariable String courseCode) {
		return R.ok(studyStageNoticeService.getStudentStudyStageNotice(courseCode));
	}

	/**
	 * 学员错题本
	 * @param dto 学员错题dto
	 * @return 响应信息主体
	 */
	@GetMapping("/error_book")
	public R<StudentErrorQuestionBookVo> getStudentErrorQuestionBook(
		@Validated StudentErrorQuestionDto dto) {
		return R.ok(studentInfoService.getStudentErrorQuestionBook(dto));
	}

	/**
	 * 学员错题本 AI 复盘。
	 *
	 * <p>错题明细仍由错题本接口返回，AI 只基于后端聚合后的错题统计和知识点名称生成复盘建议。</p>
	 *
	 * @param courseCode 课程编码
	 * @return 学员错题本 AI 复盘
	 */
	@GetMapping("/error_book_ai_advice")
	public R<StudentErrorBookAiAdviceVo> getStudentErrorBookAiAdvice(@RequestParam String courseCode) {
		return R.ok(errorBookAiAdviceService.getStudentErrorBookAiAdvice(courseCode));
	}

	/**
	 * 设置学员密码
	 * @param dto 学员密码设置dto
	 * @return 响应信息主体
	 */
	@PutMapping("/password")
	@PreAuthorize("hasAuthority('student_edit')")
	public R<?> setStudentPassword(@RequestBody @Validated StudentPasswordSetDto dto) {
		studentInfoService.setStudentPassword(dto);
		return R.ok();
	}

	/**
	 * 设置学员访问有效期
	 * @param dto 学员访问有效期设置dto
	 * @return 响应信息主体
	 */
	@PutMapping("/access_validity_period")
	@PreAuthorize("hasAuthority('student_edit')")
	public R<?> setStudentAccessValidityPeriod(@RequestBody @Validated StudentDateSetDto dto) {
		studentInfoService.setStudentAccessValidityPeriod(dto);
		return R.ok();
	}

	/**
	 * 批量设置学员考试日期（学员id列表为空表示全部学员）
	 * @param dto 学员考试日期批量设置dto
	 * @return 响应信息主体
	 */
	@PutMapping("/exam_date")
	@PreAuthorize("hasAuthority('student_edit')")
	public R<?> setStudentExamDate(@RequestBody @Validated StudentExamDateSetDto dto) {
		studentInfoService.setStudentExamDate(dto);
		return R.ok();
	}

	/**
	 * 获取学员学习统计（今日已掌握知识点/已学习天数/距离考试天数）
	 * @return 学员学习统计vo
	 */
	@GetMapping("/study_stats")
	public R<StudentStudyStatsVo> getStudentStudyStats() {
		return R.ok(studentInfoService.getStudentStudyStats());
	}

	/**
	 * 获取学员学习报告（全部课程聚合：总览 + 知识点掌握分布 + 薄弱知识点 Top5 + 按课程拆分 + 近 7 天趋势）
	 * @return 学员学习报告vo
	 */
	@GetMapping("/study_report")
	public R<StudentStudyReportVo> getStudentStudyReport() {
		return R.ok(studentInfoService.getStudentStudyReport());
	}

	/**
	 * 获取学员学习报告 AI 建议（学习统计由 /study_report 返回，本接口只返回 AI 建议文案）
	 * @return 学习报告 AI 建议vo
	 */
	@GetMapping("/study_report_ai_advice")
	public R<StudentStudyReportAdviceVo> getStudentStudyReportAdvice() {
		return R.ok(studyReportAdviceService.getStudentStudyReportAdvice());
	}

	/**
	 * 更新学员知识水平
	 * @param dto 学员知识水平dto
	 * @return 响应信息主体
	 */
	@PutMapping("/knowledge_level")
	public R<?> updateStudentKnowledgeLevel(@RequestBody @Validated
											StudentKnowledgeLevelDto dto) {
		studentInfoService.updateStudentKnowledgeLevel(dto);
		return R.ok();
	}

	/**
	 * 设置学员错题自动移除方式（true 订正正确后自动移出错题本，false 不移除仅标记已订正）
	 * @param dto 学员错题自动移除设置dto
	 * @return 响应信息主体
	 */
	@PutMapping("/error_remove_mode")
	public R<?> setStudentErrorAutoRemove(@RequestBody @Validated StudentErrorAutoRemoveSetDto dto) {
		studentInfoService.setStudentErrorAutoRemove(dto);
		return R.ok();
	}

	/**
	 * 设置学员昵称
	 * @param dto 学员昵称设置dto
	 * @return 响应信息主体
	 */
	@PutMapping("/nickname")
	public R<?> setStudentNickname(@RequestBody @Validated StudentNicknameSetDto dto) {
		studentInfoService.setStudentNickname(dto);
		return R.ok();
	}

	/**
	 * 上传学员头像
	 * @param file 头像文件
	 * @return 头像访问地址
	 */
	@PostMapping("/avatar")
	public R<String> uploadStudentAvatar(@RequestParam("file") MultipartFile file) {
		return R.ok(studentInfoService.uploadStudentAvatar(file));
	}

}
