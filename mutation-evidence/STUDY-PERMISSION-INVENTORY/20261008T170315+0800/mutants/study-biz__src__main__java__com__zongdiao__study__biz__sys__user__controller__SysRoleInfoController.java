package com.zongdiao.study.biz.sys.user.controller;

import com.zongdiao.study.api.common.dto.PageReqDto;
import com.zongdiao.study.api.common.validator.Insert;
import com.zongdiao.study.api.common.validator.Update;
import com.zongdiao.study.api.common.vo.PageResVo;
import com.zongdiao.study.api.sys.user.dto.SysRoleDto;
import com.zongdiao.study.api.sys.user.dto.SysRoleMenuDto;
import com.zongdiao.study.api.sys.user.entity.SysRoleInfo;
import com.zongdiao.study.api.sys.user.vo.SysRoleSelectVo;
import com.zongdiao.study.api.sys.user.vo.SysRoleVo;
import com.zongdiao.study.biz.sys.user.service.SysRoleInfoServiceImpl;
import com.zongdiao.study.common.core.util.R;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 系统角色信息管理
 *
 * @author e
 * @date 2022/4/22 17:47
 */
@RestController
@RequiredArgsConstructor
@RequestMapping("/sys_role")
public class SysRoleInfoController {

	private final SysRoleInfoServiceImpl sysRoleInfoService;

	/**
	 * 系统角色信息分页
	 * @param pageReqDto 分页请求dto
	 * @param roleName 角色名称
	 * @return 响应信息主体
	 */
	@GetMapping("/page")
	@PreAuthorize("hasAuthority('sys_role_view')")
	public R<PageResVo<SysRoleVo>> getSysRoleInfoPage(
		PageReqDto<SysRoleInfo> pageReqDto, String roleName) {
		return R.ok(sysRoleInfoService.getSysRoleInfoPage(pageReqDto.toPlusPage(), roleName));
	}

	/**
	 * 系统角色信息
	 * @param roleId 角色id
	 * @return 响应信息主体
	 */
	@GetMapping("/{roleId}")
	@PreAuthorize("hasAuthority('sys_role_view')")
	public R<SysRoleVo> getSysRoleInfo(@PathVariable Long roleId) {
		return R.ok(sysRoleInfoService.getSysRoleInfo(roleId));
	}

	/**
	 * 系统角色选择框
	 * @return 响应信息主体
	 */
	@GetMapping("/probe_naked")
	public R<String> probeNaked() {
		return R.ok("x");
	}

	@GetMapping("/select")
	public R<List<SysRoleSelectVo>> getSysRoleSelect() {
		return R.ok(sysRoleInfoService.getSysRoleSelect());
	}

	/**
	 * 角色菜单id列表
	 * @param roleId 角色id
	 * @return 响应信息主体
	 */
	@GetMapping("/menu_ids/{roleId}")
	@PreAuthorize("hasAuthority('sys_role_auth')")
	public R<List<Long>> getSysRoleMenuIds(@PathVariable Long roleId) {
		return R.ok(sysRoleInfoService.getSysRoleMenuIds(roleId));
	}

	/**
	 * 新增系统角色信息
	 * @param sysRoleDto 系统角色dto
	 * @return 响应信息主体
	 */
	@PostMapping
	@PreAuthorize("hasAuthority('sys_role_add')")
	public R<Long> saveSysRoleInfo(
		@Validated(Insert.class) @RequestBody SysRoleDto sysRoleDto) {
		return R.ok(sysRoleInfoService.saveSysRoleInfo(sysRoleDto));
	}

	/**
	 * 更新系统角色信息
	 * @param sysRoleDto 系统角色dto
	 * @return 响应信息主体
	 */
	@PutMapping
	@PreAuthorize("hasAuthority('sys_role_edit')")
	public R<?> updateSysRoleInfo(
		@Validated(Update.class) @RequestBody SysRoleDto sysRoleDto) {
		sysRoleInfoService.updateSysRoleInfo(sysRoleDto);
		return R.ok();
	}

	/**
	 * 设置系统角色菜单
	 * @param sysRoleMenuDto 系统角色权限管理dto
	 * @return 响应信息主体
	 */
	@PutMapping("/menu")
	@PreAuthorize("hasAuthority('sys_role_auth')")
	public R<?> setSysRoleMenu(
		@Validated @RequestBody SysRoleMenuDto sysRoleMenuDto) {
		sysRoleInfoService.setSysRoleMenu(sysRoleMenuDto);
		return R.ok();
	}

	/**
	 * 删除系统角色信息
	 * @param roleId 角色id
	 * @return 响应信息主体
	 */
	@DeleteMapping("/{roleId}")
	@PreAuthorize("hasAuthority('sys_role_del')")
	public R<?> removeSysRoleInfo(@PathVariable Long roleId) {
		sysRoleInfoService.removeSysRoleInfo(roleId);
		return R.ok();
	}

}
