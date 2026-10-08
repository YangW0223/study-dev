package com.zongdiao.study.biz.sys.token;

import cn.hutool.core.collection.CollUtil;
import cn.hutool.core.util.StrUtil;
import com.baomidou.mybatisplus.core.metadata.IPage;
import com.baomidou.mybatisplus.core.toolkit.StringPool;
import com.zongdiao.study.api.common.constant.DigitalConstant;
import com.zongdiao.study.api.common.dto.PageReqDto;
import com.zongdiao.study.api.common.vo.PageResVo;
import com.zongdiao.study.api.study.student.mapstruct.StudentMapstruct;
import com.zongdiao.study.api.sys.token.dto.SysTokenPageDto;
import com.zongdiao.study.api.sys.token.vo.SysTokenVo;
import com.zongdiao.study.api.sys.user.mapstruct.SysUserMapStruct;
import com.zongdiao.study.common.core.enums.TokenTypeEnum;
import com.zongdiao.study.common.core.service.RedisService;
import com.zongdiao.study.common.core.util.CacheKeyUtil;
import com.zongdiao.study.common.core.util.R;
import com.zongdiao.study.common.security.base.StudentUser;
import com.zongdiao.study.common.security.base.SysUser;
import com.zongdiao.study.common.security.base.TokenUser;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.Comparator;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * 系统令牌信息管理
 *
 * @author e
 * @date 2026/01/23
 */
@RestController
@RequiredArgsConstructor
@RequestMapping("/sys_token")
public class SysTokenInfoController {

	private final SysUserMapStruct sysUserMapStruct;

	private final StudentMapstruct studentMapstruct;

	private final RedisService<TokenUser> redisService;

	/**
	 * 系统令牌信息分页
	 * @param pageReqDto 分页请求dto
	 * @param dto 系统令牌分页dto
	 * @return 响应信息主体
	 */
	@GetMapping("/page")
	@PreAuthorize("hasAuthority('sys_token_view')")
	public R<PageResVo<SysTokenVo>> getSysTokenInfoPage(
		PageReqDto<SysTokenVo> pageReqDto, SysTokenPageDto dto) {

		IPage<SysTokenVo> iPage = pageReqDto.toPlusPage();
		// 获取缓存key
		String tokenType = dto.getTokenType();
		String username = dto.getUsername();
		String key = CacheKeyUtil.getAllTokenKey(null);
		if (StrUtil.isNotBlank(tokenType)) {
			String k = StrUtil.isBlank(username) ? StringPool.ASTERISK : username;
			key = StrUtil.equals(TokenTypeEnum.SYS_USER.getValue(), tokenType) ?
				CacheKeyUtil.getStudentTokenKey(k) :
				CacheKeyUtil.getSysUserTokenKey(k);
		} else if (StrUtil.isBlank(tokenType) && StrUtil.isNotBlank(username)) {
			key = CacheKeyUtil.getAllTokenKey(username);
		}
		Set<String> keys = redisService.keys(key);
		if (CollUtil.isEmpty(keys)) {
			return R.ok(new PageResVo<>(iPage));
		}

		// 收集数据
		long current = iPage.getCurrent();
		long size = iPage.getSize();
		List<String> pages = keys.stream()
			.skip((current - DigitalConstant.Int.ONE) * size)
			.limit(size)
			.collect(Collectors.toList());
		List<TokenUser> tokenUsers = redisService.gets(pages);
		List<SysUser> sysUsers = CollUtil.newArrayList();
		List<StudentUser> studentUsers = CollUtil.newArrayList();
		tokenUsers.forEach(tokenUser -> {
			if (tokenUser instanceof SysUser) {
				sysUsers.add((SysUser) tokenUser);
			} else if (tokenUser instanceof StudentUser) {
				studentUsers.add((StudentUser) tokenUser);
			}
		});

		// 按照令牌创建时间倒序
		List<SysTokenVo> vos = CollUtil.newArrayList();
		vos.addAll(sysUserMapStruct.toTokenVos(sysUsers));
		vos.addAll(studentMapstruct.toTokenVos(studentUsers));
		vos = vos.stream().sorted(Comparator.comparing(SysTokenVo::getTokenCreateTime)
			.reversed()).toList();

		return R.ok(new PageResVo<>(current, size, keys.size(), vos));
	}

	/**
	 * 删除系统令牌信息
	 * @param tokenType 令牌类型
	 * @param username 用户名
	 * @return 响应信息主体
	 */
	@DeleteMapping
	@PreAuthorize("hasAuthority('sys_token_del')")
	public R<?> removeSysTokenInfo(String tokenType, String username) {
		String key = StrUtil.equals(TokenTypeEnum.SYS_USER.getValue(), tokenType) ?
			CacheKeyUtil.getSysUserTokenKey(username) :
			CacheKeyUtil.getStudentTokenKey(username);
		redisService.del(key);
		return R.ok();
	}

}
