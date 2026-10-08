package com.zongdiao.study.biz.sys.user.controller;

import com.zongdiao.study.api.common.dto.PageReqDto;
import com.zongdiao.study.api.common.validator.Insert;
import com.zongdiao.study.api.common.validator.Update;
import com.zongdiao.study.api.common.vo.PageResVo;
import com.zongdiao.study.api.sys.user.dto.SysUserDto;
import com.zongdiao.study.api.sys.user.dto.SysUserPwdDto;
import com.zongdiao.study.api.sys.user.dto.SysUsernameLoginDto;
import com.zongdiao.study.api.sys.user.entity.SysUserInfo;
import com.zongdiao.study.api.sys.user.vo.SysUserSelectVo;
import com.zongdiao.study.api.sys.user.vo.SysUserVo;
import com.zongdiao.study.biz.sys.user.service.SysUserInfoServiceImpl;
import com.zongdiao.study.common.core.util.R;
import com.zongdiao.study.common.security.base.SysUser;
import com.zongdiao.study.common.security.util.SecurityUtil;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

/**
 * 系统用户信息管理
 *
 * @author e
 * @date 2022/4/22 17:46
 */
@RestController
@RequiredArgsConstructor
@RequestMapping("/sys_user")
public class SysUserInfoController {

	private final SysUserInfoServiceImpl sysUserInfoService;

	/**
	 * 系统用户账号密码登入
	 * @param dto 账号密码登入dto
	 * @return 响应信息主体
	 */
	@PostMapping("/username_login")
	public R<String> usernameLogin(@Validated @RequestBody SysUsernameLoginDto dto) {
		return R.ok(sysUserInfoService.usernameLogin(dto));
	}

	/**
	 * 当前系统用户信息
	 * @return 响应信息主体
	 */
	@GetMapping("/current_info")
	public R<SysUser> getCurrentUserInfo() {
		return R.ok(SecurityUtil.getSysUser());
	}

	/**
	 * 系统用户信息分页
	 * @param pageReqDto 分页请求dto
	 * @param name 姓名
	 * @return 响应信息主体
	 */
	@GetMapping("/page")
	@PreAuthorize("hasAnyAuthority('sys_user_view','sys_user_edit')")
	public R<PageResVo<SysUserVo>> getSysUserInfoPage(
		PageReqDto<SysUserInfo> pageReqDto, String name) {
		return R.ok(sysUserInfoService.getSysUserInfoPage(pageReqDto.toPlusPage(), name));
	}

	/**
	 * 系统用户信息
	 * @param userId 用户id
	 * @return 响应信息主体
	 */
	@GetMapping("/{userId}")
	@PreAuthorize("hasAuthority('sys_user_view')")
	public R<SysUserVo> getSysUserInfo(@PathVariable Long userId) {
		return R.ok(sysUserInfoService.getSysUserInfo(userId));
	}

	/**
	 * 系统用户选择框
	 * @return 响应信息主体
	 */
	@GetMapping("/select")
	@PreAuthorize("hasAuthority('sys_user_view')")
	public R<List<SysUserSelectVo>> getSysUserSelect() {
		return R.ok(sysUserInfoService.getSysUserSelect());
	}

	/**
	 * 新增系统用户信息
	 * @param sysUserDto 系统用户dto
	 * @return 响应信息主体
	 */
	@PostMapping
	@PreAuthorize("hasAuthority('sys_user_add')")
	public R<Long> saveSysUserInfo(
		@Validated(Insert.class) @RequestBody SysUserDto sysUserDto) {
		return R.ok(sysUserInfoService.saveSysUserInfo(sysUserDto));
	}

	/**
	 * 导入系统用户信息
	 * @param file 文件
	 * @return 响应信息主体
	 */
	 @PostMapping("/import")
	 @PreAuthorize("hasAuthority('sys_user_import')")
	 public R<?> importSysUserInfo(MultipartFile file) {
		 sysUserInfoService.importSysUserInfo(file);
		 return R.ok();
	 }

	/**
	 * 导出系统用户信息
	 * @param name 姓名
	 * @param response 响应
	 */
	@GetMapping("/export")
	@PreAuthorize("hasAuthority('sys_user_import')")
	public void exportSysUserInfo(String name, HttpServletResponse response) {
		sysUserInfoService.exportSysUserInfo(name, response);
	}

	/**
	 * 更新系统用户信息
	 * @param sysUserDto 系统用户dto
	 * @return 响应信息主体
	 */
	@PutMapping
	@PreAuthorize("hasAuthority('sys_user_edit')")
	public R<?> updateSysUserInfo(
		@Validated(Update.class) @RequestBody SysUserDto sysUserDto) {
		sysUserInfoService.updateSysUserInfo(sysUserDto);
		return R.ok();
	}

	/**
	 * 重置系统用户密码
	 * @param userId 用户id
	 * @return 响应信息主体
	 */
	@PutMapping("/reset_pwd/{userId}")
	@PreAuthorize("hasAuthority('sys_user_edit')")
	public R<?> resetSysUserPwd(@PathVariable Long userId) {
		sysUserInfoService.resetSysUserPwd(userId);
		return R.ok();
	}

	/**
	 * 更新系统用户密码
	 * @param sysUserPwdDto 系统用户密码dto
	 * @return 响应信息主体
	 */
	@PutMapping("/pwd")
	public R<?> updateSysUserPwd(
		@Validated @RequestBody SysUserPwdDto sysUserPwdDto) {
		sysUserInfoService.updateSysUserPwd(sysUserPwdDto);
		return R.ok();
	}

	/**
	 * 删除系统用户信息
	 * @param userId 用户id
	 * @return 响应信息主体
	 */
	@DeleteMapping("/{userId}")
	@PreAuthorize("hasAuthority('sys_user_del')")
	public R<?> removeSysUserInfo(@PathVariable Long userId) {
		sysUserInfoService.removeSysUserInfo(userId);
		return R.ok();
	}

}
