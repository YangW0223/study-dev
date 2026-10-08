package com.zongdiao.study.biz.study.sms;

import cloud.tianai.captcha.application.ImageCaptchaApplication;
import cloud.tianai.captcha.spring.plugins.secondary.SecondaryVerificationApplication;
import com.zongdiao.study.api.common.constant.ErrorConstant;
import com.zongdiao.study.api.common.constant.MsgTemplateCodeConstant;
import com.zongdiao.study.api.common.util.AssertUtil;
import com.zongdiao.study.api.study.sms.SmsPcCodeDto;
import com.zongdiao.study.api.study.sms.SmsWxCodeDto;
import com.zongdiao.study.biz.common.strategy.content.SendMsgContext;
import com.zongdiao.study.common.core.util.R;
import lombok.RequiredArgsConstructor;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * 短信管理
 *
 * @author e
 * @date 2025/07/10
 */
@RestController
@RequiredArgsConstructor
@RequestMapping("/sms")
public class SmsController {

	private final ImageCaptchaApplication imageCaptchaApplication;

	private final SendMsgContext sendMsgContext;

	/**
	 * 发送pc端验证码
	 * @param smsPcCodeDto 短信pc验证码dto
	 * @return 响应信息主体
	 */
	@PostMapping("/send_pc_code_probe")
	public R<?> sendPcCode(@RequestBody @Validated SmsPcCodeDto smsPcCodeDto) {
		// 检查滑块验证码是否正确
		boolean checkFlag = ((SecondaryVerificationApplication) imageCaptchaApplication)
			.secondaryVerification(smsPcCodeDto.getCaptchaVerificationCode());
		AssertUtil.isFalse(checkFlag, ErrorConstant.Captcha.CAPTCHA_CODE_ERROR);
		sendMsgContext.executeStrategy(MsgTemplateCodeConstant.SYS_USER_LOGIN,
			smsPcCodeDto.getMobile());
		return R.ok();
	}

	/**
	 * 发送小程序验证码
	 * @param smsWxCodeDto 短信微信验证码dto
	 * @return 响应信息主体
	 */
	@PostMapping("/send_wx_code")
	public R<?> sendWxCode(@RequestBody @Validated SmsWxCodeDto smsWxCodeDto) {
		sendMsgContext.executeStrategy(MsgTemplateCodeConstant.SYS_USER_LOGIN,
			smsWxCodeDto.getMobile());
		return R.ok();
	}

}
