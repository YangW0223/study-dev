import com.zongdiao.api.common.base.SysUser;
import com.zongdiao.api.common.enums.StatusEnum;
import com.zongdiao.api.common.enums.TokenTypeEnum;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.io.*;import java.nio.charset.StandardCharsets;import java.nio.file.*;import java.time.LocalDateTime;import java.util.*;
public class StudyVideoFixtureAuth {
 public static void main(String[] args) throws Exception {
  String name=args[1];String token=Jwts.builder().claim("token_type","sys_user").subject(name).id(UUID.randomUUID().toString()).signWith(Keys.hmacShaKeyFor(System.getenv("TOKEN_SECRET").getBytes(StandardCharsets.UTF_8))).compact();
  SysUser user=new SysUser();user.setUserId(Long.valueOf(args[0]));user.setUsername(name);user.setName("独立视频联调身份");user.setUserStatus(StatusEnum.ENABLE);user.setRoleIds(List.of());user.setPermissions(List.of("video_upload","video_view"));user.setTokenType(TokenTypeEnum.SYS_USER);user.setAccessToken(token);user.setTokenCreateTime(LocalDateTime.now());user.setTokenExpiredTime(LocalDateTime.now().plusHours(1));
  Path out=Path.of(args[2]);Files.createDirectories(out);Files.writeString(out.resolve(name+".token"),token);
  try(ObjectOutputStream stream=new ObjectOutputStream(Files.newOutputStream(out.resolve(name+".session")))){stream.writeObject(user);}
 }
}
